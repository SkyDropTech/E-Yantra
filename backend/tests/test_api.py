import pytest
import uuid
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import Base, engine, SessionLocal
from app.core.seed import migrate_seeded_camera_locations, seed_database
from app.models import Alert, Camera

@pytest.fixture(scope="session", autouse=True)
def setup_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield

@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client

def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "WildWatch"

def test_dashboard_summary(client):
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert "total_detections" in data
    assert "active_cameras_count" in data
    assert data["total_cameras_count"] == 108
    assert data["zones_monitored_count"] == 4
    assert "telemetry" in data
    assert 0 <= data["telemetry"]["battery_overall_pct"] <= 100

def test_cameras_inventory(client):
    response = client.get("/api/v1/cameras?limit=108")
    assert response.status_code == 200
    cameras = response.json()
    assert len(cameras) == 108
    assert all(21.5384 <= camera["latitude"] <= 21.8496 for camera in cameras)
    assert all(79.0845 <= camera["longitude"] <= 79.3671 for camera in cameras)
    
    # Check camera fields
    first_cam = cameras[0]
    assert first_cam["id"] == "CAM-001"
    assert first_cam["zone_id"] == "Zone A"
    assert "battery_percentage" in first_cam

def test_legacy_seeded_camera_locations_migrate_to_pench():
    db = SessionLocal()
    camera_id = f"TEST-{uuid.uuid4().hex[:8]}-001"
    camera = Camera(
        id=camera_id,
        name="Legacy demo camera",
        zone_id="Zone A",
        latitude=18.523,
        longitude=73.8567,
        location_name="Zone A - North Ridge Sector 1",
    )
    db.add(camera)
    db.commit()
    try:
        migrate_seeded_camera_locations(db)
        db.refresh(camera)
        assert 21.5384 <= camera.latitude <= 21.8496
        assert 79.0845 <= camera.longitude <= 79.3671
        assert "Approximate site" in camera.location_name
    finally:
        db.delete(camera)
        db.commit()
        db.close()

def test_cameras_filter(client):
    response = client.get("/api/v1/cameras?zone_id=Zone%20A")
    assert response.status_code == 200
    cams_zone_a = response.json()
    assert len(cams_zone_a) == 24
    for c in cams_zone_a:
        assert c["zone_id"] == "Zone A"

def test_detections_list(client):
    response = client.get("/api/v1/detections")
    assert response.status_code == 200
    detections = response.json()
    assert len(detections) > 0
    first = detections[0]
    assert "species_name" in first
    assert "confidence" in first
    assert "camera_id" in first

def test_detection_verification_flow(client):
    # Verify first detection
    response = client.get("/api/v1/detections?limit=1")
    assert response.status_code == 200
    first_det = response.json()[0]
    det_id = first_det["id"]

    patch_res = client.patch(f"/api/v1/detections/{det_id}/verify", json={"is_verified": True})
    assert patch_res.status_code == 200
    assert patch_res.json()["is_verified"] is True

def test_alerts_and_resolve(client):
    response = client.get("/api/v1/alerts")
    assert response.status_code == 200
    alerts = response.json()
    assert len(alerts) > 0
    
    first_alert = alerts[0]
    patch_res = client.patch(f"/api/v1/alerts/{first_alert['id']}/status", json={"status": "resolved"})
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "resolved"

def test_alert_operator_assignment_is_persisted(client):
    alert_id = f"test-{uuid.uuid4().hex[:12]}"
    db = SessionLocal()
    alert = Alert(
        id=alert_id,
        title="Assignment persistence test",
        alert_type="anomaly",
        severity="medium",
        zone_id="Zone A",
        description="Temporary test alert",
        status="pending",
    )
    db.add(alert)
    db.commit()
    db.close()

    try:
        response = client.patch(
            f"/api/v1/alerts/{alert_id}/assignment",
            json={"assignee": "Field Operator", "operator_task": "Inspect the camera and report back."},
        )
        assert response.status_code == 200
        assert response.json()["assignee"] == "Field Operator"
        assert response.json()["operator_task"] == "Inspect the camera and report back."

        fetched = client.get("/api/v1/alerts").json()
        persisted = next(item for item in fetched if item["id"] == alert_id)
        assert persisted["assignee"] == "Field Operator"
        assert persisted["operator_task"] == "Inspect the camera and report back."
    finally:
        db = SessionLocal()
        db.query(Alert).filter(Alert.id == alert_id).delete()
        db.commit()
        db.close()

def test_reports_csv_export(client):
    response = client.get("/api/v1/reports/export-csv")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "Record_ID,Camera_ID,Zone_ID,Zone_Name,Species_Name" in response.text

def test_reports_json_export_includes_full_record_set(client):
    response = client.get("/api/v1/reports/export-csv?format=json")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")
    data = response.json()
    assert data["record_count"] == len(data["records"])
    assert "filters" in data

def test_video_confidence_setting_is_persisted_and_used_for_processing(client, monkeypatch):
    settings_response = client.get("/api/v1/videos/settings")
    assert settings_response.status_code == 200
    original_confidence = settings_response.json()["confidence_floor"]

    try:
        update_response = client.put(
            "/api/v1/videos/settings",
            json={"confidence_floor": 0.75},
        )
        assert update_response.status_code == 200
        assert update_response.json()["confidence_floor"] == 0.75

        monkeypatch.setattr(
            "app.api.v1.endpoints.videos.process_all_videos",
            lambda db, conf_threshold, clear_existing: {"confidence_floor": conf_threshold},
        )
        process_response = client.post("/api/v1/videos/process")
        assert process_response.status_code == 200
        assert process_response.json()["confidence_floor"] == 0.75
    finally:
        client.put(
            "/api/v1/videos/settings",
            json={"confidence_floor": original_confidence},
        )

    invalid_response = client.put(
        "/api/v1/videos/settings",
        json={"confidence_floor": 1.0},
    )
    assert invalid_response.status_code == 422
