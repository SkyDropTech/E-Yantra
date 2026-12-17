import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.auth import get_current_user
from app.core.config import settings as app_settings
from app.core.database import get_db
from app.models import SystemSetting, User
from app.schemas import SystemSettingsResponse, SystemSettingsUpdate

router = APIRouter()


def get_or_create_settings(db: Session) -> SystemSetting:
    row = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    if not row:
        row = SystemSetting(
            id="default",
            min_confidence=app_settings.DEFAULT_CONFIDENCE_FLOOR,
            auto_verify_threshold=app_settings.AUTO_VERIFY_THRESHOLD,
            duplicate_window_minutes=app_settings.DUPLICATE_WINDOW_MINUTES,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@router.get("", response_model=SystemSettingsResponse)
def read_settings(db: Session = Depends(get_db)):
    return get_or_create_settings(db)


@router.put("", response_model=SystemSettingsResponse)
def update_settings(
    payload: SystemSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = get_or_create_settings(db)
    row.min_confidence = payload.min_confidence
    row.auto_verify_threshold = payload.auto_verify_threshold
    row.duplicate_window_minutes = payload.duplicate_window_minutes
    row.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    db.refresh(row)
    return row

