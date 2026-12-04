from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class RepositoryBase(BaseModel):
    repo_url: str
    default_branch: str = "main"


class RepositoryCreate(RepositoryBase):
    pass


class RepositoryResponse(RepositoryBase):
    id: str
    project_id: str
    last_commit_sha: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    primary_language: Optional[str] = "Python"


class ProjectCreate(ProjectBase):
    repo_url: Optional[str] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    primary_language: Optional[str] = None


class ProjectResponse(ProjectBase):
    id: str
    owner_id: str
    created_at: datetime
    updated_at: datetime
    repositories: List[RepositoryResponse] = []

    model_config = ConfigDict(from_attributes=True)
