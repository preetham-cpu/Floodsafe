from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..main import broadcast, get_db
from ..models import VolunteerTask
from ..schemas import VolunteerCreate, VolunteerOut, VolunteerStatusUpdate

router = APIRouter(prefix="/api/volunteers", tags=["volunteers"])


@router.get("/tasks", response_model=list[VolunteerOut])
def list_tasks(_: None = Depends(require_admin), db: Session = Depends(get_db)):
    return list(db.scalars(select(VolunteerTask).order_by(VolunteerTask.created_at.desc())))


@router.post("/tasks", response_model=VolunteerOut, status_code=201)
async def create_task(payload: VolunteerCreate, db: Session = Depends(get_db)):
    item = VolunteerTask(id=str(uuid4()), **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    await broadcast({"type": "volunteer.created", "data": VolunteerOut.model_validate(item).model_dump(mode="json")})
    return item


@router.patch("/tasks/{task_id}/status", response_model=VolunteerOut)
async def update_task(task_id: str, payload: VolunteerStatusUpdate, _: None = Depends(require_admin), db: Session = Depends(get_db)):
    item = db.get(VolunteerTask, task_id)
    if item is None:
        raise HTTPException(404, "Volunteer task not found")
    item.status = payload.status
    db.commit()
    db.refresh(item)
    await broadcast({"type": "volunteer.updated", "data": VolunteerOut.model_validate(item).model_dump(mode="json")})
    return item
