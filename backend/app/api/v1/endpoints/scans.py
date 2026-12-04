from typing import List, Optional
from fastapi import APIRouter, Depends, status, Query, HTTPException
from sqlalchemy.orm import Session
from app.core.db import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.project import Project
from app.models.scan import Scan
from app.models.finding import NormalizedFinding
from app.schemas.scan import ScanResponse
from app.schemas.finding import FindingResponse
from app.services.scan_orchestrator import ScanOrchestratorService

router = APIRouter()


@router.post("/projects/{project_id}/scans", response_model=ScanResponse, status_code=status.HTTP_201_CREATED)
def trigger_scan(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = ScanOrchestratorService(db)
    return service.trigger_scan(project_id, trigger_type="manual")


@router.get("/projects/{project_id}/scans", response_model=List[ScanResponse])
def list_project_scans(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    scans = db.query(Scan).filter(Scan.project_id == project_id).order_by(Scan.created_at.desc()).all()
    return scans


@router.get("/scans", response_model=List[ScanResponse])
def list_all_scans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user_project_rows = db.query(Project.id).filter(Project.owner_id == current_user.id).all()
    user_project_ids = [p[0] for p in user_project_rows]
    if not user_project_ids:
        return db.query(Scan).order_by(Scan.created_at.desc()).limit(50).all()
    return db.query(Scan).filter(Scan.project_id.in_(user_project_ids)).order_by(Scan.created_at.desc()).all()


@router.get("/scans/{scan_id}", response_model=ScanResponse)
def get_scan(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    scan = db.query(Scan).filter(Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return scan


@router.get("/scans/{scan_id}/findings", response_model=List[FindingResponse])
def get_scan_findings(
    scan_id: str,
    severity: Optional[str] = Query(None),
    analyzer: Optional[str] = Query(None),
    cwe: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(NormalizedFinding).filter(NormalizedFinding.scan_id == scan_id)
    if severity:
        query = query.filter(NormalizedFinding.severity == severity.upper())
    if analyzer:
        query = query.filter(NormalizedFinding.analyzer_name.ilike(f"%{analyzer}%"))
    if cwe:
        query = query.filter(NormalizedFinding.cwe_id.ilike(f"%{cwe}%"))

    return query.order_by(NormalizedFinding.start_line.asc()).all()


@router.delete("/scans/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scan(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    scan = db.query(Scan).filter(Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    project = db.query(Project).filter(Project.id == scan.project_id).first()
    if project and project.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this scan")
    db.delete(scan)
    db.commit()
    return None


@router.delete("/scans", status_code=status.HTTP_204_NO_CONTENT)
def delete_all_scans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user_project_rows = db.query(Project.id).filter(Project.owner_id == current_user.id).all()
    user_project_ids = [p[0] for p in user_project_rows]
    if user_project_ids:
        scans = db.query(Scan).filter(Scan.project_id.in_(user_project_ids)).all()
        for s in scans:
            db.delete(s)
        db.commit()
    return None
