from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class LLMReviewResponse(BaseModel):
    id: str
    is_vulnerability: bool
    confidence_score: float
    reasoning_summary: str
    evidence_citation: Optional[str] = None
    ai_specific_pattern: Optional[str] = None
    ai_pattern_reasoning: Optional[str] = None
    suggested_cwe: Optional[str] = None
    estimated_cvss_vector: Optional[str] = None
    estimated_cvss_score: Optional[float] = None
    estimated_cvss_severity: Optional[str] = None
    fix_explanation: Optional[str] = None
    secure_rewrite_code: Optional[str] = None
    patch_diff: Optional[str] = None
    llm_model_name: str

    model_config = ConfigDict(from_attributes=True)


class ReviewDecisionCreate(BaseModel):
    new_status: str
    comment: Optional[str] = None


class ReviewDecisionResponse(BaseModel):
    id: str
    reviewer_id: str
    previous_status: str
    new_status: str
    comment: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FindingResponse(BaseModel):
    id: str
    scan_id: str
    analyzer_name: str
    rule_id: str
    title: str
    description: str
    severity: str
    confidence: str
    file_path: str
    start_line: int
    end_line: int
    start_column: Optional[int] = None
    end_column: Optional[int] = None
    cwe_id: Optional[str] = None
    cwe_name: Optional[str] = None
    status: str
    created_at: datetime
    llm_reviews: List[LLMReviewResponse] = []
    review_decisions: List[ReviewDecisionResponse] = []

    model_config = ConfigDict(from_attributes=True)
