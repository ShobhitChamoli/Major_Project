from typing import List, Optional
from fastapi import APIRouter, Depends, UploadFile, File, Form, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.db import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.services.ingestion_service import IngestionService

router = APIRouter()


class FileContentUpdate(BaseModel):
    path: str
    content: str


@router.post("/{project_id}/ingest/files", status_code=status.HTTP_200_OK)
def ingest_files(
    project_id: str,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = IngestionService(db)
    return service.ingest_files(project_id, current_user.id, files)


@router.post("/{project_id}/ingest/zip", status_code=status.HTTP_200_OK)
def ingest_zip(
    project_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = IngestionService(db)
    return service.ingest_zip(project_id, current_user.id, file)


@router.post("/{project_id}/ingest/git", status_code=status.HTTP_200_OK)
def ingest_git(
    project_id: str,
    repo_url: str = Form(...),
    branch: Optional[str] = Form("main"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = IngestionService(db)
    return service.ingest_git_repo(project_id, current_user.id, repo_url, branch)


@router.get("/{project_id}/files", status_code=status.HTTP_200_OK)
def get_project_files(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = IngestionService(db)
    return service.get_workspace_files(project_id, current_user.id)


@router.get("/{project_id}/files/content", status_code=status.HTTP_200_OK)
def get_file_content(
    project_id: str,
    path: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = IngestionService(db)
    return service.get_file_content(project_id, current_user.id, path)


@router.put("/{project_id}/files/content", status_code=status.HTTP_200_OK)
def save_file_content(
    project_id: str,
    payload: FileContentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = IngestionService(db)
    return service.save_file_content(project_id, current_user.id, payload.path, payload.content)
