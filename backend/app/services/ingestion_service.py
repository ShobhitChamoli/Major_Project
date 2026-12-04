import os
import shutil
import tempfile
from typing import List, Dict, Any, Optional
from fastapi import UploadFile, HTTPException, status
from sqlalchemy.orm import Session
from app.core.config import settings
from app.repositories.project_repo import ProjectRepository
from app.security.ingestion_sandbox import IngestionSandboxSecurity
from app.services.language_detection_service import LanguageDetectionService
from app.services.git_service import GitService

STORAGE_BASE_DIR = os.path.abspath("./workspace_sandbox")


class IngestionService:
    def __init__(self, db: Session):
        self.db = db
        self.project_repo = ProjectRepository(db)

    def _get_project_workspace(self, project_id: str) -> str:
        workspace_dir = os.path.join(STORAGE_BASE_DIR, project_id)
        os.makedirs(workspace_dir, exist_ok=True)
        return workspace_dir

    def ingest_files(self, project_id: str, owner_id: str, files: List[UploadFile]) -> Dict[str, Any]:
        project = self.project_repo.get_by_id(project_id)
        if not project or project.owner_id != owner_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        workspace_dir = self._get_project_workspace(project_id)
        saved = IngestionSandboxSecurity.save_uploaded_files(files, workspace_dir)
        analysis = LanguageDetectionService.analyze_workspace(workspace_dir)

        # Update primary language
        project.primary_language = analysis["primary_language"]
        self.db.commit()

        return {
            "project_id": project_id,
            "files_ingested": len(saved),
            "language_analysis": analysis
        }

    def ingest_zip(self, project_id: str, owner_id: str, zip_file: UploadFile) -> Dict[str, Any]:
        project = self.project_repo.get_by_id(project_id)
        if not project or project.owner_id != owner_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        workspace_dir = self._get_project_workspace(project_id)

        # Save temporary zip file
        with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tmp_zip:
            shutil.copyfileobj(zip_file.file, tmp_zip)
            tmp_zip_path = tmp_zip.name

        try:
            extracted = IngestionSandboxSecurity.sanitize_and_extract_zip(tmp_zip_path, workspace_dir)
            analysis = LanguageDetectionService.analyze_workspace(workspace_dir)

            project.primary_language = analysis["primary_language"]
            self.db.commit()

            return {
                "project_id": project_id,
                "files_extracted": len(extracted),
                "language_analysis": analysis
            }
        finally:
            if os.path.exists(tmp_zip_path):
                os.remove(tmp_zip_path)

    def ingest_git_repo(self, project_id: str, owner_id: str, repo_url: str, branch: str = "main") -> Dict[str, Any]:
        project = self.project_repo.get_by_id(project_id)
        if not project or project.owner_id != owner_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        workspace_dir = self._get_project_workspace(project_id)
        git_res = GitService.clone_repository(repo_url, workspace_dir, branch)
        analysis = LanguageDetectionService.analyze_workspace(workspace_dir)

        project.primary_language = analysis["primary_language"]
        self.db.commit()

        return {
            "project_id": project_id,
            "git_metadata": git_res,
            "language_analysis": analysis
        }

    def get_workspace_files(self, project_id: str, owner_id: str) -> Dict[str, Any]:
        project = self.project_repo.get_by_id(project_id)
        if not project or project.owner_id != owner_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        workspace_dir = self._get_project_workspace(project_id)
        return LanguageDetectionService.analyze_workspace(workspace_dir)

    def get_file_content(self, project_id: str, owner_id: str, rel_path: str) -> Dict[str, Any]:
        project = self.project_repo.get_by_id(project_id)
        if not project or project.owner_id != owner_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        workspace_dir = os.path.abspath(self._get_project_workspace(project_id))
        target_path = os.path.abspath(os.path.join(workspace_dir, rel_path))

        if os.path.commonpath([workspace_dir, target_path]) != workspace_dir or not os.path.exists(target_path):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

        with open(target_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()

        return {
            "file_path": rel_path,
            "content": content,
            "lines_of_code": len(content.splitlines()),
            "size_bytes": os.path.getsize(target_path)
        }

    def save_file_content(self, project_id: str, owner_id: str, rel_path: str, content: str) -> Dict[str, Any]:
        project = self.project_repo.get_by_id(project_id)
        if not project or project.owner_id != owner_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        clean_rel = (rel_path or "main.py").lstrip("/\\")
        ext = os.path.splitext(clean_rel)[1].lower()
        if ext in {".exe", ".dll", ".so", ".dylib", ".bin", ".elf", ".sh", ".bat", ".cmd"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Security Error: Executable or binary extension '{ext}' is forbidden."
            )

        workspace_dir = os.path.abspath(self._get_project_workspace(project_id))
        target_path = os.path.abspath(os.path.join(workspace_dir, clean_rel))
        if os.path.commonpath([workspace_dir, target_path]) != workspace_dir:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Path traversal attempt detected in file path."
            )

        os.makedirs(os.path.dirname(target_path), exist_ok=True)
        with open(target_path, "w", encoding="utf-8") as f:
            f.write(content)

        analysis = LanguageDetectionService.analyze_workspace(workspace_dir)
        if analysis.get("primary_language"):
            project.primary_language = analysis["primary_language"]
            self.db.commit()

        return {
            "project_id": project_id,
            "file_path": clean_rel,
            "lines_of_code": len(content.splitlines()),
            "size_bytes": os.path.getsize(target_path),
            "status": "saved"
        }
