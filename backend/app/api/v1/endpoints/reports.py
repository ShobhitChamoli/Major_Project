from fastapi import APIRouter, Depends, status, Response
from sqlalchemy.orm import Session
from app.core.db import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.reports.report_generator import ReportGeneratorService

router = APIRouter()


@router.get("/scans/{scan_id}/report/json")
def get_json_report(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return ReportGeneratorService.generate_json_report(db, scan_id)


@router.get("/scans/{scan_id}/report/html")
def get_html_report(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    html_content = ReportGeneratorService.generate_html_report(db, scan_id)
    return Response(content=html_content, media_type="text/html")
