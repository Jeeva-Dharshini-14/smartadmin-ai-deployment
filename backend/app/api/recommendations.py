from fastapi import APIRouter, Depends, HTTPException

from app.schemas.common import ApproveRequest, SimulateRequest
from app.services import recommendation_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])


@router.post("/{recommendation_id}/simulate")
def simulate(recommendation_id: str, body: SimulateRequest, user=Depends(get_current_user)):
    result = recommendation_service.simulate(recommendation_id, candidate_name=body.candidate_name)
    if not result:
        raise HTTPException(404, "Recommendation not found or no viable candidate")
    return result


@router.post("/{recommendation_id}/approve")
def approve(recommendation_id: str, body: ApproveRequest, user=Depends(get_current_user)):
    result = recommendation_service.approve(
        recommendation_id, candidate_name=body.candidate_name, user=user["name"]
    )
    if not result:
        raise HTTPException(404, "Recommendation not found or no viable candidate")
    return result
