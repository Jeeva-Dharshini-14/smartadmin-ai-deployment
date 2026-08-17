from fastapi import APIRouter, Depends, HTTPException

from app.schemas.common import TimetableSlotCreate, TimetableSlotUpdate
from app.services import teacher_service, timetable_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/timetable", tags=["timetable"])


@router.get("")
def get_timetable(class_name: str | None = None, day: str | None = None, user=Depends(get_current_user)):
    return timetable_service.get_timetable(class_name=class_name, day=day)


@router.post("")
def create_slot(body: TimetableSlotCreate, user=Depends(get_current_user)):
    teacher = teacher_service.get_teacher(body.teacher_id)
    if not teacher:
        raise HTTPException(404, f"No teacher with id '{body.teacher_id}'")

    # Hard constraints, same spirit as the scheduling engine: a class can't
    # have two subjects in one period, and a teacher can't teach two
    # classes in one period. Checked here too (not just in the scheduler)
    # because this is a direct manual entry path, not routed through
    # engine/scheduler.py.
    if timetable_service.slot_conflicts_with_existing(body.class_name, body.day, body.period):
        raise HTTPException(
            409, f"Class {body.class_name} already has a period {body.period} slot on {body.day}."
        )
    if not timetable_service.is_teacher_free(body.teacher_id, body.day, body.period):
        raise HTTPException(
            409, f"{teacher['name']} is already teaching another class at period {body.period} on {body.day}."
        )

    data = body.model_dump()
    data["teacher_name"] = teacher["name"]
    return timetable_service.create_slot(data)


@router.put("/{slot_id}")
def update_slot(slot_id: str, body: TimetableSlotUpdate, user=Depends(get_current_user)):
    from app.firebase.store import get_db
    patch = {k: v for k, v in body.model_dump().items() if v is not None}
    updated = get_db().collection("timetable").update(slot_id, patch)
    if not updated:
        raise HTTPException(404, "Timetable slot not found")
    return updated


@router.delete("/{slot_id}")
def delete_slot(slot_id: str, user=Depends(get_current_user)):
    deleted = timetable_service.delete_slot(slot_id)
    if not deleted:
        raise HTTPException(404, "Timetable slot not found")
    return {"deleted": True, "id": slot_id}
