from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.finding import NormalizedFinding, ReviewDecision
from app.models.user import User


class ReviewService:
    def __init__(self, db: Session):
        self.db = db

    def triage_finding(
        self,
        finding_id: str,
        reviewer_id: str,
        new_status: str,
        comment: Optional[str] = None
    ) -> NormalizedFinding:
        valid_statuses = {"UNTRIAGED", "CONFIRMED", "FALSE_POSITIVE", "NEEDS_REVIEW", "FIXED", "ACCEPTED_RISK"}
        new_status_upper = new_status.upper().strip()

        if new_status_upper not in valid_statuses:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid review status '{new_status}'. Allowed: {valid_statuses}"
            )

        finding = self.db.query(NormalizedFinding).filter(NormalizedFinding.id == finding_id).first()
        if not finding:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Finding not found")

        prev_status = finding.status
        finding.status = new_status_upper

        # Record audit trail decision
        audit_record = ReviewDecision(
            finding_id=finding.id,
            reviewer_id=reviewer_id,
            previous_status=prev_status,
            new_status=new_status_upper,
            comment=comment
        )
        self.db.add(audit_record)
        self.db.commit()
        self.db.refresh(finding)

        return finding

    def get_audit_trail(self, finding_id: str) -> List[ReviewDecision]:
        return self.db.query(ReviewDecision).filter(ReviewDecision.finding_id == finding_id).order_by(ReviewDecision.created_at.desc()).all()
