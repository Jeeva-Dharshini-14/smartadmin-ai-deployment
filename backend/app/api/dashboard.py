from fastapi import APIRouter, Depends

from app.services import dashboard_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary")
def get_summary(user=Depends(get_current_user)):
    return dashboard_service.summary()


@router.get("/briefing")
def get_briefing(user=Depends(get_current_user)):
    return dashboard_service.briefing()
