from typing import List
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.repositories.project_repo import ProjectRepository
from app.schemas.project import ProjectCreate, ProjectResponse
from app.models.project import Project


class ProjectService:
    def __init__(self, db: Session):
        self.project_repo = ProjectRepository(db)

    def create_project(self, owner_id: str, project_in: ProjectCreate) -> Project:
        return self.project_repo.create(owner_id, project_in)

    def get_user_projects(self, owner_id: str) -> List[Project]:
        return self.project_repo.get_all_by_owner(owner_id)

    def get_project_by_id(self, project_id: str, owner_id: str) -> Project:
        project = self.project_repo.get_by_id(project_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
        if project.owner_id != owner_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to access this project"
            )
        return project

    def delete_project(self, project_id: str, owner_id: str) -> bool:
        project = self.get_project_by_id(project_id, owner_id)
        return self.project_repo.delete(project.id)
