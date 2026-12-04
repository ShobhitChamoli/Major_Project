from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.db import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.finding import FindingResponse, ReviewDecisionCreate, ReviewDecisionResponse
from app.services.review_service import ReviewService

router = APIRouter()


@router.post("/findings/{finding_id}/review", response_model=FindingResponse)
def triage_finding(
    finding_id: str,
    review_in: ReviewDecisionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = ReviewService(db)
    return service.triage_finding(finding_id, current_user.id, review_in.new_status, review_in.comment)


@router.get("/findings/{finding_id}/decisions", response_model=List[ReviewDecisionResponse])
def get_finding_audit_trail(
    finding_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = ReviewService(db)
    return service.get_audit_trail(finding_id)
