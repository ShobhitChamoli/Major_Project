from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class ScanStageResponse(BaseModel):
    id: str
    stage_name: str
    status: str
    error_message: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class AnalyzerRunResponse(BaseModel):
    id: str
    analyzer_name: str
    analyzer_version: Optional[str] = None
    status: str
    findings_count: int
    execution_time_seconds: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class ScanCreate(BaseModel):
    project_id: str
    trigger_type: str = "manual"
    commit_sha: Optional[str] = None


class ScanResponse(BaseModel):
    id: str
    project_id: str
    commit_sha: Optional[str] = None
    status: str
    current_stage: str
    progress_percentage: int
    duration_seconds: Optional[float] = None
    files_analyzed: int
    lines_of_code: int
    trigger_type: str
    created_at: datetime
    updated_at: datetime
    stages: List[ScanStageResponse] = []
    analyzer_runs: List[AnalyzerRunResponse] = []

    model_config = ConfigDict(from_attributes=True)
