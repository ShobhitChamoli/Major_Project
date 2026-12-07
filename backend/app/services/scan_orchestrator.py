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

        # Stage 3.5: ML Model Classification (TF-IDF + Logistic Regression)
        scan.current_stage = "ML_CLASSIFICATION"
        scan.progress_percentage = 80
        self.db.commit()

        self._run_ml_classification(scan, workspace_dir)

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

    def _run_ml_classification(self, scan: Scan, workspace_dir: str) -> None:
        """Runs the trained TF-IDF + Logistic Regression classifier across all workspace code files."""
        ml_start = time.perf_counter()
        vuln_count = 0
        try:
            from app.api.v1.endpoints.ml import _get_or_train_model
            model = _get_or_train_model(self.db)
            code_exts = {".py", ".js", ".jsx", ".ts", ".tsx"}

            for root, dirs, files in os.walk(workspace_dir):
                dirs[:] = [d for d in dirs if d not in {"node_modules", ".git", "venv", "__pycache__"}]
                for fname in files:
                    if os.path.splitext(fname)[1].lower() not in code_exts:
                        continue
                    abs_path = os.path.join(root, fname)
                    rel_path = os.path.relpath(abs_path, workspace_dir)
                    try:
                        with open(abs_path, "r", encoding="utf-8", errors="ignore") as f:
                            code = f.read()
                    except Exception:
                        continue
                    if not code.strip():
                        continue

                    pred = model.predict(code)
                    if pred.get("is_vulnerable"):
                        vuln_count += 1
                        prob = float(pred.get("probability", 0.0))
                        prob_pct = round(prob * 100, 1)
                        top_tokens = ", ".join(
                            f"{t['token']} ({t['weight_contribution']:+})"
                            for t in pred.get("top_features", [])[:4]
                        )
                        norm_db = NormalizedFinding(
                            scan_id=scan.id,
                            analyzer_name="ML Classifier",
                            rule_id="ML-TFIDF-LOGREG",
                            title=f"ML Model Detection: {pred['label']} ({prob_pct}% confidence)",
                            description=(
                                f"TF-IDF + L2 Logistic Regression classified '{rel_path}' as {pred['label']} "
                                f"with {prob_pct}% probability. Key signals: {top_tokens or 'N/A'}."
                            ),
                            severity="HIGH" if prob >= 0.75 else "MEDIUM",
                            confidence="HIGH" if prob >= 0.75 else "MEDIUM",
                            file_path=rel_path,
                            start_line=1,
                            end_line=max(1, len(code.splitlines())),
                            cwe_id=None,
                            cwe_name="ML Pattern Classification",
                            status="UNTRIAGED",
                        )
                        self.db.add(norm_db)

            ml_elapsed = round(max(0.01, time.perf_counter() - ml_start), 2)
            self.db.add(AnalyzerRun(
                scan_id=scan.id,
                analyzer_name="ML Classifier",
                analyzer_version="TF-IDF+LogReg",
                status="COMPLETED",
                findings_count=vuln_count,
                execution_time_seconds=ml_elapsed,
            ))
        except Exception:
            self.db.add(AnalyzerRun(
                scan_id=scan.id,
                analyzer_name="ML Classifier",
                analyzer_version="TF-IDF+LogReg",
                status="FAILED",
                findings_count=0,
                execution_time_seconds=round(max(0.01, time.perf_counter() - ml_start), 2),
            ))
        self.db.commit()
