import datetime
import uuid
import cv2
import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from app.core.auth import get_current_user
from app.core.database import get_db
from app.models import Alert, Camera, Detection, Species, User
from app.schemas import CameraResponse, CameraStatusUpdate, DetectionCreate
from app.api.v1.endpoints.detections import (
    _extract_frame_detections,
    get_yolo_model,
    persist_detection_record,
)

router = APIRouter()


def _latest_species_by_camera(db: Session, camera_ids: List[str]) -> dict[str, str]:
    """Fetch latest detected species name per camera in two bulk queries (avoids N+1)."""
    if not camera_ids:
        return {}
    subq = (
        db.query(
            Detection.camera_id,
            func.max(Detection.timestamp).label("max_ts"),
        )
        .filter(Detection.camera_id.in_(camera_ids))
        .group_by(Detection.camera_id)
        .subquery()
    )
    rows = (
        db.query(Detection.camera_id, Species.common_name)
        .join(
            subq,
            (Detection.camera_id == subq.c.camera_id)
            & (Detection.timestamp == subq.c.max_ts),
        )
        .join(Species, Detection.species_id == Species.id)
        .all()
    )
    return {cam_id: name for cam_id, name in rows}


@router.get("", response_model=List[CameraResponse])
def get_cameras(
    zone_id: Optional[str] = Query(None, description="Filter by zone ID (e.g. Zone A)"),
    status: Optional[str] = Query(None, description="Filter by status (online, offline, maintenance)"),
    search: Optional[str] = Query(None, description="Search by camera ID or location"),
    limit: int = Query(108, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Camera).options(joinedload(Camera.zone_rel))
    if zone_id and zone_id != "all":
        query = query.filter(Camera.zone_id == zone_id)
    if status and status != "all":
        query = query.filter(Camera.status == status)
    if search:
        search_fmt = f"%{search}%"
        query = query.filter(
            (Camera.id.ilike(search_fmt)) | (Camera.location_name.ilike(search_fmt))
        )

    cameras = query.offset(offset).limit(limit).all()
    latest_species_map = _latest_species_by_camera(db, [c.id for c in cameras])

    response = []
    for c in cameras:
        cam_dict = CameraResponse.model_validate(c)
        cam_dict.last_detection_species = latest_species_map.get(c.id)
        cam_dict.zone_name = c.zone_rel.name if c.zone_rel else c.zone_id
        response.append(cam_dict)

    return response


@router.get("/{camera_id}", response_model=CameraResponse)
def get_camera(camera_id: str, db: Session = Depends(get_db)):
    camera = (
        db.query(Camera)
        .options(joinedload(Camera.zone_rel))
        .filter(Camera.id == camera_id)
        .first()
    )
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")

    res = CameraResponse.model_validate(camera)
    res.zone_name = camera.zone_rel.name if camera.zone_rel else camera.zone_id
    latest_species_map = _latest_species_by_camera(db, [camera.id])
    res.last_detection_species = latest_species_map.get(camera.id)
    return res


@router.patch("/{camera_id}/status", response_model=CameraResponse)
def update_camera_status(
    camera_id: str,
    payload: CameraStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")

    if payload.status not in ["online", "offline", "maintenance"]:
        raise HTTPException(status_code=400, detail="Invalid status value")

    camera.status = payload.status
    db.commit()
    db.refresh(camera)
    return get_camera(camera_id, db)


@router.post("/{camera_id}/ingest")
async def ingest_camera_capture(
    camera_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Edge Camera-Trap Ingestion Webhook:
    Receives a raw capture from a field camera, runs YOLOv8, stores Detection in SQLite,
    updates camera heartbeat, and auto-raises a priority Alert for rare/endangered species.
    """
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")

    contents = await file.read()
    img = cv2.imdecode(np.frombuffer(contents, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Invalid camera capture image")

    camera.status = "online"
    camera.last_capture_time = datetime.datetime.now(datetime.timezone.utc)
    db.commit()

    model = get_yolo_model()
    if model is None:
        return {"status": "heartbeat_recorded", "camera_id": camera_id, "detections": 0}

    objs, primary_info, max_conf = _extract_frame_detections(
        model, img, conf_threshold=0.20, filename=file.filename or "", animals_only=True
    )
    if not objs or not primary_info:
        return {"status": "no_wildlife_detected", "camera_id": camera_id, "detections": 0}

    primary_box = objs[0]["boundingBox"]
    det = persist_detection_record(
        db,
        DetectionCreate(
            species_name=primary_info["species"],
            scientific_name=primary_info["scientific"],
            rarity=primary_info["rarity"],
            camera_id=camera.id,
            zone_id=camera.zone_id,
            confidence=round(max_conf, 2),
            count=len(objs),
            behaviour=primary_info["behaviour"],
            bbox_x=primary_box["x"],
            bbox_y=primary_box["y"],
            bbox_w=primary_box["width"],
            bbox_h=primary_box["height"],
            image_url=camera.thumbnail_url or "/images/animals/bengal_tiger.jpg",
        ),
    )

    alert_created = None
    if det.is_rare:
        alert = Alert(
            id=f"alt-{uuid.uuid4().hex[:8]}",
            title=f"{primary_info['species']} captured on {camera.id}",
            alert_type="rare_species",
            severity="high",
            zone_id=camera.zone_id,
            camera_id=camera.id,
            description=f"{primary_info['rarity']} species detected ({det.confidence:.0%} confidence) at {camera.location_name or camera.zone_id}.",
            evidence=f"Detection {det.id} ingested via {camera.id}",
            status="pending",
        )
        db.add(alert)
        db.commit()
        alert_created = alert.id

    return {
        "status": "ingested",
        "camera_id": camera.id,
        "detection_id": det.id,
        "species": primary_info["species"],
        "confidence": det.confidence,
        "count": len(objs),
        "alert_id": alert_created,
    }
