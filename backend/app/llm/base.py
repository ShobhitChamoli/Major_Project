from abc import ABC, abstractmethod
from typing import Optional, Dict, Any
from pydantic import BaseModel, ConfigDict


class LLMReviewOutputSchema(BaseModel):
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
    llm_model_name: str = "gemini-1.5-pro"

    model_config = ConfigDict(from_attributes=True)


class BaseLLMProvider(ABC):

    @property
    @abstractmethod
    def name(self) -> str:
        pass

    @abstractmethod
    def review_code_finding(
        self,
        source_code: str,
        finding_meta: Dict[str, Any]
    ) -> LLMReviewOutputSchema:
        """
        Performs structured LLM security review over source code context and SAST finding.
        """
        pass
