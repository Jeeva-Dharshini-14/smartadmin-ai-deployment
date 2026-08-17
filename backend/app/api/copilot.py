from fastapi import APIRouter, Depends

from app.schemas.common import CopilotQuery
from app.services import copilot_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/copilot", tags=["copilot"])


@router.post("/query")
def query(body: CopilotQuery, user=Depends(get_current_user)):
    return copilot_service.answer(body.message)
