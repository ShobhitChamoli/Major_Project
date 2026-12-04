from sqlalchemy import Column, String, Integer, Float, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class Scan(BaseModel):
    __tablename__ = "scans"

    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    commit_sha = Column(String(100), nullable=True)
    status = Column(String(50), default="QUEUED", nullable=False, index=True)
    current_stage = Column(String(100), default="INGESTION", nullable=False)
    progress_percentage = Column(Integer, default=0, nullable=False)
    duration_seconds = Column(Float, nullable=True)
    files_analyzed = Column(Integer, default=0, nullable=False)
    lines_of_code = Column(Integer, default=0, nullable=False)
    trigger_type = Column(String(50), default="manual", nullable=False)  # manual, zip, git, experiment

    project = relationship("Project", back_populates="scans")
    stages = relationship("ScanStage", back_populates="scan", cascade="all, delete-orphan")
    analyzer_runs = relationship("AnalyzerRun", back_populates="scan", cascade="all, delete-orphan")
    raw_findings = relationship("RawFinding", back_populates="scan", cascade="all, delete-orphan")
    normalized_findings = relationship("NormalizedFinding", back_populates="scan", cascade="all, delete-orphan")


class ScanStage(BaseModel):
    __tablename__ = "scan_stages"

    scan_id = Column(String(36), ForeignKey("scans.id", ondelete="CASCADE"), nullable=False)
    stage_name = Column(String(100), nullable=False)
    status = Column(String(50), default="PENDING", nullable=False)
    error_message = Column(Text, nullable=True)

    scan = relationship("Scan", back_populates="stages")


class AnalyzerRun(BaseModel):
    __tablename__ = "analyzer_runs"

    scan_id = Column(String(36), ForeignKey("scans.id", ondelete="CASCADE"), nullable=False)
    analyzer_name = Column(String(50), nullable=False)
    analyzer_version = Column(String(50), nullable=True)
    status = Column(String(50), default="RUNNING", nullable=False)
    findings_count = Column(Integer, default=0, nullable=False)
    execution_time_seconds = Column(Float, nullable=True)

    scan = relationship("Scan", back_populates="analyzer_runs")
