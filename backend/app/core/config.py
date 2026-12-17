from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    PROJECT_NAME: str = "WildWatch"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Resolve SQLite relative to backend/ so running from root or backend/ uses one DB
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'wildwatch.db').as_posix()}"

    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]

    DEFAULT_CONFIDENCE_FLOOR: float = 0.70
    AUTO_VERIFY_THRESHOLD: float = 0.90
    DUPLICATE_WINDOW_MINUTES: int = 15
    MODEL_WEIGHTS_PATH: str = "models/yolov8n.pt"
    GEMINI_API_KEY: str = ""
    AUTH_SECRET_KEY: str = "wildwatch-dev-secret-change-in-prod"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
