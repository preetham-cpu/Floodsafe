from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..main import broadcast, citizen_verification_valid, get_db
from ..models import HazardReport
from ..schemas import HazardCreate, HazardOut, VerifyUpdate

router = APIRouter(prefix="/api/hazards", tags=["hazards"])


@router.get("", response_model=list[HazardOut])
def list_hazards(db: Session = Depends(get_db)):
    return list(db.scalars(select(HazardReport).order_by(HazardReport.created_at.desc())))


@router.post("", response_model=HazardOut, status_code=201)
async def create_hazard(payload: HazardCreate, db: Session = Depends(get_db)):
    if not citizen_verification_valid(payload.reported_by, payload.verification_token):
        raise HTTPException(status_code=401, detail="Phone verification is required")
    item = HazardReport(id=str(uuid4()), **payload.model_dump(exclude={"verification_token"}))
    db.add(item)
    db.commit()
    db.refresh(item)
    await broadcast({"type": "hazard.created", "data": HazardOut.model_validate(item).model_dump(mode="json")})
    return item


@router.patch("/{hazard_id}/verify", response_model=HazardOut)
async def verify_hazard(hazard_id: str, payload: VerifyUpdate, _: None = Depends(require_admin), db: Session = Depends(get_db)):
    item = db.get(HazardReport, hazard_id)
    if item is None:
        raise HTTPException(404, "Hazard report not found")
    item.verified = payload.verified
    db.commit()
    db.refresh(item)
    await broadcast({"type": "hazard.updated", "data": HazardOut.model_validate(item).model_dump(mode="json")})
    return item
