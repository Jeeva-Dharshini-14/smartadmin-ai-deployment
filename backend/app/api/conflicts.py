from fastapi import APIRouter, Depends, HTTPException

from app.services import conflict_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/conflicts", tags=["conflicts"])


@router.get("")
def list_conflicts(status: str | None = None, user=Depends(get_current_user)):
    return conflict_service.list_conflicts(status=status)


@router.get("/{conflict_id}")
def get_conflict(conflict_id: str, user=Depends(get_current_user)):
    conflict = conflict_service.get_conflict(conflict_id)
    if not conflict:
        raise HTTPException(404, "Conflict not found")
    return conflict


@router.post("/detect")
def detect_conflicts(user=Depends(get_current_user)):
    """Manually re-scans every currently-absent teacher and (re)creates
    conflicts + recommendations for them."""
    return conflict_service.detect_all()


@router.get("/{conflict_id}/recommendations")
def get_recommendations(conflict_id: str, user=Depends(get_current_user)):
    from app.services import recommendation_service
    rec = recommendation_service.get_recommendation(conflict_id)
    if not rec:
        raise HTTPException(404, "Conflict not found")
    return rec
