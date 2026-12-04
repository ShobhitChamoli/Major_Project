from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.project import Project, Repository
from app.schemas.project import ProjectCreate


class ProjectRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, project_id: str) -> Optional[Project]:
        return self.db.query(Project).filter(Project.id == project_id).first()

    def get_all_by_owner(self, owner_id: str) -> List[Project]:
        return self.db.query(Project).filter(Project.owner_id == owner_id).all()

    def create(self, owner_id: str, project_in: ProjectCreate) -> Project:
        db_project = Project(
            name=project_in.name,
            description=project_in.description,
            primary_language=project_in.primary_language,
            owner_id=owner_id
        )
        self.db.add(db_project)
        self.db.commit()
        self.db.refresh(db_project)

        if project_in.repo_url:
            repo = Repository(
                project_id=db_project.id,
                repo_url=project_in.repo_url
            )
            self.db.add(repo)
            self.db.commit()
            self.db.refresh(db_project)

        return db_project

    def delete(self, project_id: str) -> bool:
        project = self.get_by_id(project_id)
        if not project:
            return False
        self.db.delete(project)
        self.db.commit()
        return True
