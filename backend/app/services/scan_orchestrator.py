import os
import time
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.scan import Scan, ScanStage, AnalyzerRun
from app.models.finding import RawFinding, NormalizedFinding
from app.analyzers.orchestrator import AnalyzerOrchestrator
from app.services.deduplication_service import DeduplicationService
from app.services.language_detection_service import LanguageDetectionService
from app.services.cvss_calculator import CVSS31Calculator

STORAGE_BASE_DIR = os.path.abspath("./workspace_sandbox")


class ScanOrchestratorService:
    def __init__(self, db: Session):
        self.db = db

    def trigger_scan(self, project_id: str, trigger_type: str = "manual") -> Scan:
        """
        Creates and starts a scan pipeline for the target project.
        """
        scan = Scan(
            project_id=project_id,
            status="RUNNING",
            current_stage="STATIC_ANALYSIS",
            progress_percentage=10,
            trigger_type=trigger_type
        )
        self.db.add(scan)
        self.db.commit()
        self.db.refresh(scan)

        # Run pipeline logic
        self.execute_scan_pipeline(scan.id)
        return scan

    def execute_scan_pipeline(self, scan_id: str) -> Scan:
        start_time = time.time()
        scan = self.db.query(Scan).filter(Scan.id == scan_id).first()
        if not scan:
            raise ValueError(f"Scan {scan_id} not found")

        workspace_dir = os.path.join(STORAGE_BASE_DIR, scan.project_id)
        if not os.path.exists(workspace_dir):
            os.makedirs(workspace_dir, exist_ok=True)

        # Stage 1: Language Detection
        scan.current_stage = "LANGUAGE_DETECTION"
        scan.progress_percentage = 25
        self.db.commit()

        analysis = LanguageDetectionService.analyze_workspace(workspace_dir)
        scan.files_analyzed = analysis["total_files"]
        scan.lines_of_code = analysis["total_lines_of_code"]
        self.db.commit()

        # Stage 2: Static Analysis (Bandit + Semgrep + CodeQL)
        scan.current_stage = "STATIC_ANALYSIS"
        scan.progress_percentage = 50
        self.db.commit()

        orchestrator = AnalyzerOrchestrator()
        raw_findings, raw_runs_meta = orchestrator.execute_all(workspace_dir)

        # Save Analyzer Run metadata
        for analyzer_name, meta in raw_runs_meta.items():
            ar = AnalyzerRun(
                scan_id=scan.id,
                analyzer_name=analyzer_name,
                analyzer_version="1.0.0",
                status="COMPLETED" if "error" not in meta else "FAILED",
                findings_count=meta.get("findings_count", 0),
                execution_time_seconds=1.5
            )
            self.db.add(ar)

        # Stage 3: Normalization & Deduplication
        scan.current_stage = "DEDUPLICATION"
        scan.progress_percentage = 75
        self.db.commit()

        dedup_findings = DeduplicationService.deduplicate(raw_findings)

        # Save Normalized Findings to DB
        for item in dedup_findings:
            score, vector, cvss_sev = CVSS31Calculator.estimate_cvss(item.severity, item.cwe_id)
            norm_db = NormalizedFinding(
                scan_id=scan.id,
                analyzer_name=item.analyzer_name,
                rule_id=item.rule_id,
                title=item.title,
                description=item.description,
                severity=item.severity,
                confidence=item.confidence,
                file_path=item.file_path,
                start_line=item.start_line,
                end_line=item.end_line,
                start_column=item.start_column,
                end_column=item.end_column,
                cwe_id=item.cwe_id,
                cwe_name=item.cwe_name,
                status="UNTRIAGED"
            )
            self.db.add(norm_db)

        self.db.commit()

        # Stage 4: LLM Security Reasoning Layer
        scan.current_stage = "LLM_REASONING"
        scan.progress_percentage = 90
        self.db.commit()

        try:
            from app.services.llm_review_service import LLMReviewService
            llm_service = LLMReviewService(self.db)
            llm_service.review_scan_findings(scan.id)
        except Exception:
            pass

        # Complete Pipeline
        scan.current_stage = "COMPLETED"
        scan.status = "COMPLETED"
        scan.progress_percentage = 100
        scan.duration_seconds = round(time.time() - start_time, 2)
        self.db.commit()
        self.db.refresh(scan)

        return scan
