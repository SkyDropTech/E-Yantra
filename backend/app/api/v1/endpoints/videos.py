import glob
import os
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models import ModelVersion
from app.schemas import VideoInferenceSettings
from app.services.video_detector import VIDEOS_DIR, process_all_videos

router = APIRouter()

def _active_model(db: Session) -> ModelVersion | None:
    return (
        db.query(ModelVersion)
        .filter(ModelVersion.is_active.is_(True))
        .order_by(ModelVersion.created_at.desc())
        .first()
    )


@router.get("/settings", response_model=VideoInferenceSettings)
def get_video_settings(db: Session = Depends(get_db)):
    model = _active_model(db)
    if model is None:
        raise HTTPException(status_code=503, detail="No active model is configured.")
    return VideoInferenceSettings(confidence_floor=model.confidence_floor)


@router.put("/settings", response_model=VideoInferenceSettings)
def update_video_settings(
    payload: VideoInferenceSettings,
    db: Session = Depends(get_db),
):
    model = _active_model(db)
    if model is None:
        raise HTTPException(status_code=503, detail="No active model is configured.")
    model.confidence_floor = payload.confidence_floor
    db.commit()
    db.refresh(model)
    return VideoInferenceSettings(confidence_floor=model.confidence_floor)


@router.get("")
def list_videos():
    """List all camera-trap videos available in the /videos folder."""
    video_paths = sorted(glob.glob(str(VIDEOS_DIR / "*.mp4")))
    return [
        {
            "filename": os.path.basename(p),
            "video_url": f"/videos/{os.path.basename(p)}",
            "size_mb": round(os.path.getsize(p) / (1024 * 1024), 2),
        }
        for p in video_paths
    ]


@router.post("/process")
def process_videos_endpoint(
    conf: float | None = Query(None, ge=0.1, le=0.95),
    clear_existing: bool = Query(True),
    db: Session = Depends(get_db),
):
    """Run YOLOv8 + ByteTrack deduplicated detection on all /videos/*.mp4 and store in DB."""
    model = _active_model(db)
    confidence_floor = conf
    if confidence_floor is None:
        confidence_floor = model.confidence_floor if model else settings.DEFAULT_CONFIDENCE_FLOOR
    return process_all_videos(db, conf_threshold=confidence_floor, clear_existing=clear_existing)
