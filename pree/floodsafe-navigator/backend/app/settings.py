import os
from urllib.parse import quote


def enabled(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


DEMO_MODE = enabled(os.getenv("DEMO_MODE"), False)
_database_url = os.getenv("DATABASE_URL", "").strip()
if not _database_url and os.getenv("DB_HOST"):
    _db_password = quote(os.getenv("POSTGRES_PASSWORD", "demo-only-password"), safe="")
    _database_url = f"postgresql+psycopg://floodsafe:{_db_password}@{os.environ['DB_HOST']}:5432/floodsafe"
DATABASE_URL = _database_url or "sqlite:///./floodsafe.db"
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "demo-admin-password" if DEMO_MODE else "")
SESSION_SECRET = os.getenv("SESSION_SECRET", "demo-session-secret-not-for-production-use" if DEMO_MODE else "")
COOKIE_SECURE = enabled(os.getenv("COOKIE_SECURE"), not DEMO_MODE)
CORS_ORIGINS = [item.strip() for item in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if item.strip()]


def validate_production_settings() -> None:
    if DEMO_MODE:
        return
    if len(ADMIN_PASSWORD) < 16:
        raise RuntimeError("Set ADMIN_PASSWORD to a unique secret of at least 16 characters.")
    if len(SESSION_SECRET.encode("utf-8")) < 32 or SESSION_SECRET.startswith("demo-"):
        raise RuntimeError("Set SESSION_SECRET to a unique random value of at least 32 bytes.")
    if not COOKIE_SECURE:
        raise RuntimeError("COOKIE_SECURE must be true outside demo mode.")
    if DATABASE_URL.startswith("sqlite"):
        raise RuntimeError("Production mode requires a persistent PostgreSQL DATABASE_URL.")
    if "demo-only-password" in DATABASE_URL:
        raise RuntimeError("Replace the demo PostgreSQL password before production deployment.")
    if not CORS_ORIGINS or any(not origin.startswith("https://") for origin in CORS_ORIGINS):
        raise RuntimeError("Production CORS_ORIGINS must contain only exact HTTPS frontend origins.")
