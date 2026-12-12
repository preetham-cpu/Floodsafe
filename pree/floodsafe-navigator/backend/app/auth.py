import base64
import hashlib
import hmac
import json
import time

from fastapi import HTTPException, Request, status

from .settings import ADMIN_PASSWORD, SESSION_SECRET

SESSION_COOKIE = "floodsafe_session"
SESSION_SECONDS = 8 * 60 * 60


def _signature(payload: str) -> str:
    digest = hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("ascii"), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


def create_session_token() -> str:
    password_version = hashlib.sha256(ADMIN_PASSWORD.encode("utf-8")).hexdigest()[:16]
    raw_payload = json.dumps(
        {"sub": "admin", "exp": int(time.time()) + SESSION_SECONDS, "ver": password_version},
        separators=(",", ":"),
    )
    payload = base64.urlsafe_b64encode(raw_payload.encode("utf-8")).decode("ascii").rstrip("=")
    return f"{payload}.{_signature(payload)}"


def is_admin(request: Request) -> bool:
    token = request.cookies.get(SESSION_COOKIE, "")
    try:
        payload, signature = token.split(".", 1)
        if not hmac.compare_digest(signature, _signature(payload)):
            return False
        decoded = base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4))
        claims = json.loads(decoded)
        current_version = hashlib.sha256(ADMIN_PASSWORD.encode("utf-8")).hexdigest()[:16]
        return (
            claims.get("sub") == "admin"
            and hmac.compare_digest(claims.get("ver", ""), current_version)
            and int(claims.get("exp", 0)) > time.time()
        )
    except (ValueError, TypeError, json.JSONDecodeError):
        return False


def verify_admin_password(candidate: str) -> bool:
    return hmac.compare_digest(candidate.encode("utf-8"), ADMIN_PASSWORD.encode("utf-8"))


def require_admin(request: Request) -> None:
    if not is_admin(request):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin sign-in required")
