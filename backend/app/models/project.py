from sqlalchemy import Column, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class Project(BaseModel):
    __tablename__ = "projects"

    name = Column(String(255), index=True, nullable=False)
    description = Column(Text, nullable=True)
    primary_language = Column(String(50), nullable=True)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    owner = relationship("User", back_populates="projects")
    repositories = relationship("Repository", back_populates="project", cascade="all, delete-orphan")
    scans = relationship("Scan", back_populates="project", cascade="all, delete-orphan")


class Repository(BaseModel):
    __tablename__ = "repositories"

    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    repo_url = Column(String(512), nullable=False)
    default_branch = Column(String(100), default="main", nullable=False)
    last_commit_sha = Column(String(100), nullable=True)

    project = relationship("Project", back_populates="repositories")
