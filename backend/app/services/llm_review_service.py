import os
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.models.finding import NormalizedFinding, LLMReview
from app.models.scan import Scan
from app.llm.gemini import GeminiProvider

STORAGE_BASE_DIR = os.path.abspath("./workspace_sandbox")


class LLMReviewService:
    def __init__(self, db: Session):
        self.db = db
        self.llm_provider = GeminiProvider()

    def review_scan_findings(self, scan_id: str) -> List[LLMReview]:
        scan = self.db.query(Scan).filter(Scan.id == scan_id).first()
        if not scan:
            raise ValueError(f"Scan {scan_id} not found")

        workspace_dir = os.path.join(STORAGE_BASE_DIR, scan.project_id)
        findings = self.db.query(NormalizedFinding).filter(NormalizedFinding.scan_id == scan_id).all()

        reviews: List[LLMReview] = []

        for finding in findings:
            # Retrieve source code context
            file_abs = os.path.join(workspace_dir, finding.file_path)
            source_code = ""
            if os.path.exists(file_abs):
                try:
                    with open(file_abs, "r", encoding="utf-8", errors="ignore") as f:
                        lines = f.readlines()
                        start = max(0, finding.start_line - 10)
                        end = min(len(lines), finding.end_line + 10)
                        source_code = "".join(lines[start:end])
                except Exception:
                    pass

            finding_meta = {
                "analyzer_name": finding.analyzer_name,
                "rule_id": finding.rule_id,
                "cwe_id": finding.cwe_id,
                "file_path": finding.file_path,
                "start_line": finding.start_line,
                "end_line": finding.end_line,
                "title": finding.title,
                "description": finding.description
            }

            review_out = self.llm_provider.review_code_finding(source_code, finding_meta)

            db_review = LLMReview(
                finding_id=finding.id,
                is_vulnerability=review_out.is_vulnerability,
                confidence_score=review_out.confidence_score,
                reasoning_summary=review_out.reasoning_summary,
                evidence_citation=review_out.evidence_citation,
                ai_specific_pattern=review_out.ai_specific_pattern,
                ai_pattern_reasoning=review_out.ai_pattern_reasoning,
                suggested_cwe=review_out.suggested_cwe,
                estimated_cvss_vector=review_out.estimated_cvss_vector,
                estimated_cvss_score=review_out.estimated_cvss_score,
                estimated_cvss_severity=review_out.estimated_cvss_severity,
                fix_explanation=review_out.fix_explanation,
                secure_rewrite_code=review_out.secure_rewrite_code,
                patch_diff=review_out.patch_diff,
                llm_model_name=review_out.llm_model_name
            )
            self.db.add(db_review)
            reviews.append(db_review)

        self.db.commit()
        return reviews
