from uuid import uuid4
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..main import broadcast, citizen_verification_valid, get_db
from ..models import SOSPin
from ..schemas import SOSCreate, SOSOut

router = APIRouter(prefix="/api/sos", tags=["sos"])


@router.get("", response_model=list[SOSOut])
def list_sos(_: None = Depends(require_admin), db: Session = Depends(get_db)):
    return list(db.scalars(select(SOSPin).order_by(SOSPin.created_at.desc())))


@router.post("", response_model=SOSOut, status_code=201)
async def create_sos(payload: SOSCreate, db: Session = Depends(get_db)):
    if not citizen_verification_valid(payload.phone, payload.verification_token):
        raise HTTPException(status_code=401, detail="Phone verification is required")
    item = SOSPin(id=str(uuid4()), **payload.model_dump(exclude={"verification_token"}))
    db.add(item)
    db.commit()
    db.refresh(item)
    await broadcast({"type": "sos.created", "data": SOSOut.model_validate(item).model_dump(mode="json")})
    return item


@router.patch("/{sos_id}/status", response_model=SOSOut)
async def update_sos(sos_id: str, status: Literal["open", "assigned", "resolved"], _: None = Depends(require_admin), db: Session = Depends(get_db)):
    item = db.get(SOSPin, sos_id)
    if item is None:
        raise HTTPException(404, "SOS record not found")
    item.status = status
    db.commit()
    db.refresh(item)
    await broadcast({"type": "sos.updated", "data": SOSOut.model_validate(item).model_dump(mode="json")})
    return item
