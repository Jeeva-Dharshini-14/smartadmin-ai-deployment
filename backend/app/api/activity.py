from fastapi import APIRouter, Depends

from app.services import activity_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/activity", tags=["activity"])


@router.get("")
def list_activity(limit: int = 50, user=Depends(get_current_user)):
    return activity_service.list_activities(limit=limit)
