from sqlalchemy import Column, String, Float, Integer, Text, JSON, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class Dataset(BaseModel):
    __tablename__ = "datasets"

    name = Column(String(255), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    version = Column(String(50), nullable=False)
    total_samples = Column(Integer, default=0, nullable=False)

    samples = relationship("DatasetSample", back_populates="dataset", cascade="all, delete-orphan")


class DatasetSample(BaseModel):
    __tablename__ = "dataset_samples"

    dataset_id = Column(String(36), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    source_origin = Column(String(100), nullable=False) # ai_generated, human_written, synthetic
    ai_model = Column(String(100), nullable=True)
    language = Column(String(50), nullable=False)
    code_content = Column(Text, nullable=False)
    file_name = Column(String(255), nullable=False)
    task_type = Column(String(100), nullable=True)

    dataset = relationship("Dataset", back_populates="samples")
    ground_truth = relationship("GroundTruthLabel", back_populates="sample", uselist=False, cascade="all, delete-orphan")


class GroundTruthLabel(BaseModel):
    __tablename__ = "ground_truth_labels"

    sample_id = Column(String(36), ForeignKey("dataset_samples.id", ondelete="CASCADE"), nullable=False)
    is_vulnerable = Column(Boolean, nullable=False)
    cwe_id = Column(String(50), nullable=True)
    severity = Column(String(20), nullable=True)
    ai_pattern = Column(String(255), nullable=True)
    vulnerable_start_line = Column(Integer, nullable=True)
    vulnerable_end_line = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)

    sample = relationship("DatasetSample", back_populates="ground_truth")


class Experiment(BaseModel):
    __tablename__ = "experiments"

    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    dataset_version = Column(String(50), nullable=False)
    configuration_snapshot = Column(JSON, nullable=False)

    runs = relationship("ExperimentRun", back_populates="experiment", cascade="all, delete-orphan")


class ExperimentRun(BaseModel):
    __tablename__ = "experiment_runs"

    experiment_id = Column(String(36), ForeignKey("experiments.id", ondelete="CASCADE"), nullable=False)
    system_type = Column(String(50), nullable=False) # bandit_baseline, semgrep_baseline, codeql_baseline, hybrid_system
    status = Column(String(50), default="COMPLETED", nullable=False)
    precision = Column(Float, nullable=True)
    recall = Column(Float, nullable=True)
    f1_score = Column(Float, nullable=True)
    fpr = Column(Float, nullable=True)
    fnr = Column(Float, nullable=True)
    detection_time_seconds = Column(Float, nullable=True)

    experiment = relationship("Experiment", back_populates="runs")
