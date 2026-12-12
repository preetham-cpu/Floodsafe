from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..main import broadcast, get_db
from ..models import Shelter
from ..schemas import CapacityUpdate, ShelterOut

router = APIRouter(prefix="/api/shelters", tags=["shelters"])


def present(shelter: Shelter) -> dict:
    return {**{key: getattr(shelter, key) for key in ("id", "name", "address", "lat", "lng", "capacity", "occupied", "accessible", "contact")},
            "available": max(0, shelter.capacity - shelter.occupied)}


@router.get("", response_model=list[ShelterOut])
def list_shelters(db: Session = Depends(get_db)):
    return [present(item) for item in db.scalars(select(Shelter).order_by(Shelter.name))]


@router.patch("/{shelter_id}/capacity", response_model=ShelterOut)
async def update_capacity(shelter_id: str, payload: CapacityUpdate, _: None = Depends(require_admin), db: Session = Depends(get_db)):
    shelter = db.get(Shelter, shelter_id)
    if not shelter:
        raise HTTPException(404, "Shelter not found")
    if payload.occupied > shelter.capacity:
        raise HTTPException(422, "Occupied count cannot exceed capacity")
    shelter.occupied = payload.occupied
    db.commit()
    db.refresh(shelter)
    result = present(shelter)
    await broadcast({"type": "shelter.updated", "data": result})
    return result
