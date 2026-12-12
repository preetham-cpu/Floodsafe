import json
import os
import time
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import Session, sessionmaker

from .auth import SESSION_COOKIE, SESSION_SECONDS, create_session_token, is_admin, verify_admin_password
from .models import Base, HazardReport, RoadEdge, RoadNode, Shelter, SOSPin, VolunteerTask
from .schemas import AdminLogin, BootstrapOut, SessionStatus, VerificationRequest, VerificationConfirm, VerificationStatus
from .settings import CORS_ORIGINS as origins, COOKIE_SECURE, DATABASE_URL, DEMO_MODE, validate_production_settings
from .seed import EMERGENCY_CONTACTS as DEMO_EMERGENCY_CONTACTS, seed_if_empty

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
    pool_pre_ping=True,
    pool_recycle=1800,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    validate_production_settings()
    emergency_contacts()
    if DEMO_MODE:
        Base.metadata.create_all(bind=engine)
        with SessionLocal() as db:
            seed_if_empty(db)
    else:
        with SessionLocal() as db:
            if not all(db.scalar(select(func.count()).select_from(model)) for model in (RoadNode, RoadEdge, Shelter)):
                raise RuntimeError("Import verified road and shelter data before starting in production mode.")
    yield


app = FastAPI(title="FloodSafe Hubballi API", version="1.0.0", lifespan=lifespan, docs_url=None if not DEMO_MODE else "/docs", redoc_url=None if not DEMO_MODE else "/redoc")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
connections: set[WebSocket] = set()
login_attempts: dict[str, list[float]] = {}
public_write_attempts: dict[tuple[str, str], list[float]] = {}
verification_codes: dict[str, tuple[str, float]] = {}
verification_tokens: dict[str, tuple[str, float]] = {}


def emergency_contacts() -> dict[str, str]:
    if DEMO_MODE:
        return DEMO_EMERGENCY_CONTACTS
    try:
        contacts = json.loads(os.getenv("EMERGENCY_CONTACTS_JSON") or "{}")
    except json.JSONDecodeError as exc:
        raise RuntimeError("EMERGENCY_CONTACTS_JSON must be a JSON object of verified contacts.") from exc
    if not isinstance(contacts, dict) or any(not isinstance(key, str) or not isinstance(value, str) for key, value in contacts.items()):
        raise RuntimeError("EMERGENCY_CONTACTS_JSON must map contact names to phone numbers.")
    return contacts


@app.middleware("http")
async def enforce_allowed_origins(request: Request, call_next):
    origin = request.headers.get("origin")
    if origin and request.method in {"POST", "PUT", "PATCH", "DELETE"} and origin not in origins:
        return JSONResponse(status_code=403, content={"detail": "Origin is not allowed"})
    limits = {"/api/hazards": 20, "/api/sos": 5, "/api/volunteers/tasks": 5}
    limit = limits.get(request.url.path) if request.method == "POST" else None
    if limit:
        client_id = request.client.host if request.client else "unknown"
        key = (client_id, request.url.path)
        now = time.monotonic()
        attempts = [attempt for attempt in public_write_attempts.get(key, []) if now - attempt < 60]
        if len(attempts) >= limit:
            return JSONResponse(status_code=429, content={"detail": "Too many submissions. Please try again later."}, headers={"Retry-After": "60"})
        attempts.append(now)
        public_write_attempts[key] = attempts
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


async def broadcast(message: dict) -> None:
    if message.get("type", "").startswith(("sos.", "volunteer.")):
        message = {"type": "refresh"}
    stale = []
    for socket in connections:
        try:
            await socket.send_text(json.dumps(message))
        except (RuntimeError, WebSocketDisconnect):
            stale.append(socket)
    for socket in stale:
        connections.discard(socket)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/ready")
def readiness():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ready", "database": "ok"}


@app.get("/api/auth/session", response_model=SessionStatus)
def session_status(request: Request):
    return {"authenticated": is_admin(request)}


@app.post("/api/auth/login", response_model=SessionStatus)
def login(payload: AdminLogin, request: Request, response: Response):
    client_id = request.client.host if request.client else "unknown"
    now = time.monotonic()
    attempts = [attempt for attempt in login_attempts.get(client_id, []) if now - attempt < 900]
    if len(attempts) >= 5:
        raise HTTPException(status_code=429, detail="Too many sign-in attempts. Try again in 15 minutes.")
    if not verify_admin_password(payload.password):
        attempts.append(now)
        login_attempts[client_id] = attempts
        raise HTTPException(status_code=401, detail="Invalid admin password")
    login_attempts.pop(client_id, None)
    response.set_cookie(
        SESSION_COOKIE,
        create_session_token(),
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="strict",
        path="/",
    )
    return {"authenticated": True}


@app.post("/api/auth/logout", response_model=SessionStatus)
def logout(response: Response):
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, secure=COOKIE_SECURE, samesite="strict")
    return {"authenticated": False}


def citizen_verification_valid(phone: str, token: str | None) -> bool:
    if DEMO_MODE:
        if not token:
            return True
        entry = verification_tokens.get(token)
        return bool(entry and entry[0] == phone and time.time() < entry[1])
    return False


@app.post("/api/verify/request", response_model=VerificationStatus)
def request_verification(payload: VerificationRequest):
    if not DEMO_MODE:
        raise HTTPException(status_code=503, detail="SMS verification provider is not configured.")
    code = f"{secrets.randbelow(900000) + 100000}"
    verification_codes[payload.phone] = (code, time.time() + 600)
    return {"verified": False, "token": None, "demo_code": code}


@app.post("/api/verify/confirm", response_model=VerificationStatus)
def confirm_verification(payload: VerificationConfirm):
    if not DEMO_MODE:
        raise HTTPException(status_code=503, detail="SMS verification provider is not configured.")
    entry = verification_codes.get(payload.phone)
    if not entry or entry[1] < time.time() or not secrets.compare_digest(entry[0], payload.code):
        raise HTTPException(status_code=401, detail="Invalid or expired verification code")
    token = secrets.token_urlsafe(32)
    verification_tokens[token] = (payload.phone, time.time() + 3600)
    verification_codes.pop(payload.phone, None)
    return {"verified": True, "token": token, "demo_code": None}


@app.get("/api/bootstrap", response_model=BootstrapOut)
def bootstrap(request: Request, db: Session = Depends(get_db)):
    shelters = list(db.scalars(select(Shelter)))
    authenticated = is_admin(request)
    return {
        "shelters": [{**{key: getattr(s, key) for key in ("id", "name", "address", "lat", "lng", "capacity", "occupied", "accessible", "contact")},
                      "available": max(0, s.capacity - s.occupied)} for s in shelters],
        "hazards": list(db.scalars(select(HazardReport))),
        "nodes": list(db.scalars(select(RoadNode))),
        "edges": list(db.scalars(select(RoadEdge))),
        "emergency_contacts": emergency_contacts(),
        "sos": list(db.scalars(select(SOSPin))) if authenticated else [],
        "volunteers": list(db.scalars(select(VolunteerTask))) if authenticated else [],
    }


@app.websocket("/ws/live")
async def live_updates(websocket: WebSocket):
    await websocket.accept()
    connections.add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        connections.discard(websocket)


from .routes import hazards, routing, shelters, sos, volunteers

app.include_router(shelters.router)
app.include_router(hazards.router)
app.include_router(routing.router)
app.include_router(sos.router)
app.include_router(volunteers.router)
