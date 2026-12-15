import contextlib
from pathlib import Path
from sqlalchemy import inspect, text
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.core.seed import migrate_seeded_camera_locations, seed_database
from app.core.species_labels import ensure_species_records, refresh_generated_wildlife_alerts
from app.api.v1.api import api_router


def ensure_alert_assignment_columns():
    columns = {column["name"] for column in inspect(engine).get_columns("alerts")}
    with engine.begin() as connection:
        if "assignee" not in columns:
            connection.execute(text("ALTER TABLE alerts ADD COLUMN assignee VARCHAR(100)"))
        if "operator_task" not in columns:
            connection.execute(text("ALTER TABLE alerts ADD COLUMN operator_task TEXT"))


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist and seed baseline data
    Base.metadata.create_all(bind=engine)
    ensure_alert_assignment_columns()
    db = SessionLocal()
    try:
        seed_database(db)
        migrate_seeded_camera_locations(db)
        ensure_species_records(db)
        refresh_generated_wildlife_alerts(db)
    finally:
        db.close()
    yield
    # Shutdown logic if needed

app = FastAPI(
    title=f"{settings.PROJECT_NAME} Wildlife Monitoring API",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    description="Backend REST API for WildWatch camera-trap wildlife detection, 108 sensor fleet telemetry, and ecological triage.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health Check
@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
        "database": "connected",
    }

# Mount v1 endpoints
app.include_router(api_router, prefix=settings.API_V1_STR)

# Serve extracted frame snapshots and source videos
BACKEND_DIR = Path(__file__).resolve().parents[1]
MEDIA_DIR = BACKEND_DIR / "media"
MEDIA_DIR.mkdir(parents=True, exist_ok=True)
(MEDIA_DIR / "frames").mkdir(parents=True, exist_ok=True)
VIDEOS_DIR = BACKEND_DIR.parent / "videos"
VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

app.mount("/media", StaticFiles(directory=str(MEDIA_DIR)), name="media")
app.mount("/videos", StaticFiles(directory=str(VIDEOS_DIR)), name="videos")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
