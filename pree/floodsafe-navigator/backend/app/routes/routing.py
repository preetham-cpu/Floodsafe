from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..main import get_db
from ..routing import find_route
from ..routes.shelters import present
from ..schemas import RouteOut, RouteRequest

router = APIRouter(prefix="/api/routing", tags=["routing"])


@router.post("/route", response_model=RouteOut)
def calculate_route(payload: RouteRequest, db: Session = Depends(get_db)):
    try:
        result = find_route(
            db, (payload.origin.lat, payload.origin.lng),
            (payload.destination.lat, payload.destination.lng) if payload.destination else None,
            payload.mode, payload.avoid_hazards, payload.shelter_only,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if result["shelter"] is not None:
        result["shelter"] = present(result["shelter"])
    return result
