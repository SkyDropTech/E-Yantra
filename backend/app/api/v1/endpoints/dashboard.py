from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models import Camera, Detection, Species, Zone
from app.schemas import DashboardSummaryResponse, TelemetryResponse

router = APIRouter()

@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(db: Session = Depends(get_db)):
    total_detections = db.query(Detection).count()
    species_count = db.query(Detection.species_id).distinct().count()
    total_cameras = db.query(Camera).count()
    active_cameras = db.query(Camera).filter(Camera.status == "online").count()
    zones_count = db.query(Zone).count()
    cameras = db.query(Camera).all()

    # Conservative heuristic for unique animals
    est_unique = max(1, int(total_detections * 0.18)) if total_detections > 0 else 0

    # Species distribution
    species_records = db.query(Species).all()
    species_dist = []
    color_map = {
        "Chital (Spotted Deer)": "#10b981",
        "Wild Boar": "#b45309",
        "Monkey (Rhesus Macaque)": "#3b82f6",
        "Peacock (Indian Peafowl)": "#8b5cf6",
        "Indian Leopard": "#f59e0b",
    }
    for sp in species_records:
        c = db.query(Detection).filter(Detection.species_id == sp.id).count()
        if c > 0:
            pct = round((c / total_detections) * 100, 1) if total_detections > 0 else 0
            species_dist.append({
                "name": sp.common_name,
                "value": c,
                "percentage": pct,
                "color": color_map.get(sp.common_name, "#94a3b8")
            })

    # Zone detections
    zones = db.query(Zone).all()
    zone_dets = []
    for z in zones:
        zc = db.query(Detection).filter(Detection.zone_id == z.id).count()
        zone_dets.append({
            "zone": z.id,
            "name": z.name,
            "count": zc,
        })

    # Fleet telemetry is aggregated from configured camera records.
    telemetry = TelemetryResponse(
        storage_used_gb=sum(camera.storage_used_gb for camera in cameras),
        storage_total_gb=sum(camera.storage_total_gb for camera in cameras),
        battery_overall_pct=round(
            sum(camera.battery_percentage for camera in cameras) / len(cameras)
        ) if cameras else 0,
        active_cameras_count=active_cameras,
        total_cameras_count=total_cameras,
    )

    return DashboardSummaryResponse(
        total_detections=total_detections,
        unique_animals_estimated=est_unique,
        species_identified_count=species_count,
        active_cameras_count=active_cameras,
        total_cameras_count=total_cameras,
        zones_monitored_count=zones_count,
        telemetry=telemetry,
        species_distribution=species_dist,
        zone_detections=zone_dets,
    )


@router.get("/daily-activity")
def get_daily_activity(db: Session = Depends(get_db)):
    """Return day-wise unique animal detections grouped by date and zone."""
    detections = db.query(Detection).order_by(Detection.timestamp.asc()).all()
    by_day: dict = {}
    for d in detections:
        day_str = d.timestamp.strftime("%Y-%m-%d")
        if day_str not in by_day:
            by_day[day_str] = {"date": day_str, "total": 0, "Zone A": 0, "Zone B": 0, "Zone C": 0, "Zone D": 0}
        by_day[day_str]["total"] += d.count
        if d.zone_id in by_day[day_str]:
            by_day[day_str][d.zone_id] += d.count

    return list(by_day.values())
