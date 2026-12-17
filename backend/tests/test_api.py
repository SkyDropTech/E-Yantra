import os
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import Base, engine, SessionLocal
from app.core.seed import seed_database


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


@pytest.fixture
def auth_headers(client):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@wildwatch.org", "password": "ranger123"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "WildWatch"


def test_auth_login_and_protection(client, auth_headers):
    # Protected endpoints must reject unauthenticated mutations
    unauth = client.put(
        "/api/v1/settings",
        json={"min_confidence": 0.75, "auto_verify_threshold": 0.90, "duplicate_window_minutes": 15},
    )
    assert unauth.status_code == 401

    me_res = client.get("/api/v1/auth/me", headers=auth_headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "admin@wildwatch.org"
    assert me_res.json()["role"] == "admin"


def test_dashboard_summary(client):
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert "total_detections" in data
    assert "active_cameras_count" in data
    assert data["total_cameras_count"] == 108
    assert data["zones_monitored_count"] == 4
    assert "telemetry" in data
    assert 0 < data["telemetry"]["battery_overall_pct"] <= 100


def test_cameras_inventory(client):
    response = client.get("/api/v1/cameras?limit=108")
    assert response.status_code == 200
    cameras = response.json()
    assert len(cameras) == 108

    first_cam = cameras[0]
    assert first_cam["id"] == "CAM-001"
    assert first_cam["zone_id"] == "Zone A"
    assert "battery_percentage" in first_cam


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


def test_detection_verification_flow(client, auth_headers):
    response = client.get("/api/v1/detections?limit=1")
    assert response.status_code == 200
    first_det = response.json()[0]
    det_id = first_det["id"]

    patch_res = client.patch(
        f"/api/v1/detections/{det_id}/verify",
        json={"is_verified": True},
        headers=auth_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["is_verified"] is True


def test_alerts_and_resolve(client, auth_headers):
    response = client.get("/api/v1/alerts")
    assert response.status_code == 200
    alerts = response.json()
    assert len(alerts) > 0

    first_alert = alerts[0]
    patch_res = client.patch(
        f"/api/v1/alerts/{first_alert['id']}/status",
        json={"status": "resolved"},
        headers=auth_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "resolved"


def test_reports_csv_export(client):
    response = client.get("/api/v1/reports/export-csv")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "Record_ID,Camera_ID,Zone,Species" in response.text


def test_settings_persistence(client, auth_headers):
    get_res = client.get("/api/v1/settings")
    assert get_res.status_code == 200
    orig = get_res.json()

    put_res = client.put(
        "/api/v1/settings",
        json={
            "min_confidence": 0.75,
            "auto_verify_threshold": 0.92,
            "duplicate_window_minutes": 20,
        },
        headers=auth_headers,
    )
    assert put_res.status_code == 200
    assert put_res.json()["min_confidence"] == 0.75

    client.put("/api/v1/settings", json=orig, headers=auth_headers)


def test_dashboard_trends_horizons(client):
    for window in ("30d", "90d", "1y"):
        res = client.get(f"/api/v1/dashboard/trends?window={window}")
        assert res.status_code == 200
        body = res.json()
        assert body["window"] == window
        assert len(body["series"]) > 0
        assert "trapNights" in body["kpis"]


def test_species_and_zones_endpoints(client):
    sp_res = client.get("/api/v1/species")
    assert sp_res.status_code == 200
    assert len(sp_res.json()) >= 8

    zn_res = client.get("/api/v1/zones")
    assert zn_res.status_code == 200
    zones = zn_res.json()
    assert len(zones) == 4
    assert sum(z["total_cameras"] for z in zones) == 108


def test_create_detection_persistence(client, auth_headers):
    res = client.post(
        "/api/v1/detections",
        json={
            "species_name": "Plains Zebra",
            "scientific_name": "Equus quagga",
            "rarity": "Near Threatened",
            "camera_id": "CAM-001",
            "zone_id": "Zone A",
            "confidence": 0.95,
            "count": 1,
            "behaviour": "Grazing",
            "image_url": "/images/multi_species_savanna.jpg",
        },
        headers=auth_headers,
    )
    assert res.status_code == 201
    created = res.json()
    assert created["species_name"] == "Plains Zebra"
    assert created["is_verified"] is True


def test_camera_ingest_webhook(client, auth_headers):
    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
    img_path = os.path.join(repo_root, "frontend", "public", "images", "animals", "asian_elephant.jpg")
    if not os.path.exists(img_path):
        pytest.skip("Sample test image not available")

    with open(img_path, "rb") as f:
        res = client.post(
            "/api/v1/cameras/CAM-001/ingest",
            files={"file": ("elephant.jpg", f, "image/jpeg")},
            headers=auth_headers,
        )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ingested"
    assert body["species"] == "Asian Elephant"
    assert body["alert_id"] is not None


def test_video_multi_animal_switching(client, tmp_path):
    import cv2

    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
    img1_path = os.path.join(repo_root, "scratch", "zebra.jpg")
    img2_path = os.path.join(repo_root, "frontend", "public", "images", "animals", "asian_elephant.jpg")
    if not (os.path.exists(img1_path) and os.path.exists(img2_path)):
        pytest.skip("Sample test images not available")

    im1 = cv2.resize(cv2.imread(img1_path), (640, 360))
    im2 = cv2.resize(cv2.imread(img2_path), (640, 360))
    vid_path = str(tmp_path / "sequential_animals.mp4")
    writer = cv2.VideoWriter(vid_path, cv2.VideoWriter_fourcc(*"mp4v"), 10.0, (640, 360))
    for _ in range(15):
        writer.write(im1)
    for _ in range(15):
        writer.write(im2)
    writer.release()

    with open(vid_path, "rb") as f:
        res = client.post(
            "/api/v1/detections/ai-detect-video",
            files={"file": ("sequential_animals.mp4", f, "video/mp4")},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    assert data["totalShots"] >= 2
    species_seq = [s["species"] for s in data["shots"]]
    assert "Plains Zebra" in species_seq
    assert "Asian Elephant" in species_seq
    # Ensure persistent track IDs are attached
    assert any("trackId" in obj for s in data["shots"] for obj in s.get("detectedObjects", []))
