from sqlalchemy import Column, String, Integer, Float, Text, JSON, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from app.models.base import BaseModel


class RawFinding(BaseModel):
    __tablename__ = "raw_findings"

    scan_id = Column(String(36), ForeignKey("scans.id", ondelete="CASCADE"), nullable=False)
    analyzer_name = Column(String(50), nullable=False)
    rule_id = Column(String(255), nullable=False)
    raw_payload = Column(JSON, nullable=False)

    scan = relationship("Scan", back_populates="raw_findings")


class NormalizedFinding(BaseModel):
    __tablename__ = "normalized_findings"

    scan_id = Column(String(36), ForeignKey("scans.id", ondelete="CASCADE"), nullable=False, index=True)
    analyzer_name = Column(String(50), nullable=False)
    rule_id = Column(String(255), nullable=False)
    title = Column(String(512), nullable=False)
    description = Column(Text, nullable=False)
    severity = Column(String(20), nullable=False, index=True)  # CRITICAL, HIGH, MEDIUM, LOW, INFO
    confidence = Column(String(20), nullable=False)            # HIGH, MEDIUM, LOW
    file_path = Column(String(1024), nullable=False, index=True)
    start_line = Column(Integer, nullable=False)
    end_line = Column(Integer, nullable=False)
    start_column = Column(Integer, nullable=True)
    end_column = Column(Integer, nullable=True)
    cwe_id = Column(String(50), nullable=True, index=True)      # e.g., CWE-798
    cwe_name = Column(String(255), nullable=True)
    status = Column(String(50), default="UNTRIAGED", nullable=False, index=True) # UNTRIAGED, CONFIRMED, FALSE_POSITIVE, FIXED, ACCEPTED_RISK

    scan = relationship("Scan", back_populates="normalized_findings")
    llm_reviews = relationship("LLMReview", back_populates="finding", cascade="all, delete-orphan")
    review_decisions = relationship("ReviewDecision", back_populates="finding", cascade="all, delete-orphan")


class LLMReview(BaseModel):
    __tablename__ = "llm_reviews"

    finding_id = Column(String(36), ForeignKey("normalized_findings.id", ondelete="CASCADE"), nullable=False)
    is_vulnerability = Column(Boolean, nullable=False)
    confidence_score = Column(Float, nullable=False)
    reasoning_summary = Column(Text, nullable=False)
    evidence_citation = Column(Text, nullable=True)
    ai_specific_pattern = Column(String(255), nullable=True)
    ai_pattern_reasoning = Column(Text, nullable=True)
    suggested_cwe = Column(String(50), nullable=True)
    estimated_cvss_vector = Column(String(255), nullable=True)
    estimated_cvss_score = Column(Float, nullable=True)
    estimated_cvss_severity = Column(String(20), nullable=True)
    fix_explanation = Column(Text, nullable=True)
    secure_rewrite_code = Column(Text, nullable=True)
    patch_diff = Column(Text, nullable=True)
    llm_model_name = Column(String(100), nullable=False)

    finding = relationship("NormalizedFinding", back_populates="llm_reviews")


class ReviewDecision(BaseModel):
    __tablename__ = "review_decisions"

    finding_id = Column(String(36), ForeignKey("normalized_findings.id", ondelete="CASCADE"), nullable=False)
    reviewer_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    previous_status = Column(String(50), nullable=False)
    new_status = Column(String(50), nullable=False)
    comment = Column(Text, nullable=True)

    finding = relationship("NormalizedFinding", back_populates="review_decisions")
    reviewer = relationship("User", back_populates="review_decisions")
