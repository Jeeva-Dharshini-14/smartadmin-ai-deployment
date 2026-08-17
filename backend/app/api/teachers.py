from fastapi import APIRouter, Depends, HTTPException

from app.schemas.common import TeacherCreate, TeacherUpdate
from app.services import teacher_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/teachers", tags=["teachers"])

# NOTE on route paths: every path below uses "" / "/{id}" against a prefix
# that has NO trailing slash (see main.py — router registered as-is).
# FastAPI treats "/api/teachers" and "/api/teachers/" as different routes
# and issues a 307 redirect between them, which drops the Authorization
# header on some HTTP clients — the "trailing-slash POST problem" this
# project has hit before. Keeping every decorator path as "" (never "/")
# avoids that entirely; do not change these to "/".


@router.get("")
def list_teachers(user=Depends(get_current_user)):
    return teacher_service.get_teachers()


@router.post("")
def create_teacher(body: TeacherCreate, user=Depends(get_current_user)):
    return teacher_service.create_teacher(body.model_dump())


@router.get("/{teacher_id}")
def get_teacher(teacher_id: str, user=Depends(get_current_user)):
    teacher = teacher_service.get_teacher(teacher_id)
    if not teacher:
        raise HTTPException(404, "Teacher not found")
    return teacher


@router.put("/{teacher_id}")
def update_teacher(teacher_id: str, body: TeacherUpdate, user=Depends(get_current_user)):
    patch = body.model_dump(exclude_unset=True)
    if not patch:
        raise HTTPException(400, "No fields provided to update")
    updated = teacher_service.update_teacher(teacher_id, patch)
    if not updated:
        raise HTTPException(404, "Teacher not found")
    return updated


@router.delete("/{teacher_id}")
def delete_teacher(teacher_id: str, user=Depends(get_current_user)):
    deleted = teacher_service.delete_teacher(teacher_id)
    if not deleted:
        raise HTTPException(404, "Teacher not found")
    return {"deleted": True, "id": teacher_id}
