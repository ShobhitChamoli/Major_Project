import pytest
from app.evaluation.metrics_engine import MetricsEngine
from app.reports.report_generator import ReportGeneratorService
from app.models.scan import Scan
from app.models.finding import NormalizedFinding


def test_metrics_engine_calculations():
    # TP=80, FP=10, FN=20, TN=90, Time=15.5
    metrics = MetricsEngine.calculate_metrics(tp=80, fp=10, fn=20, tn=90, detection_time_seconds=15.5)

    assert metrics["true_positives"] == 80
    assert metrics["false_positives"] == 10
    assert metrics["false_negatives"] == 20
    assert metrics["true_negatives"] == 90

    # Precision = 80 / 90 ~ 0.8889
    assert metrics["precision"] == 0.8889
    # Recall = 80 / 100 = 0.8000
    assert metrics["recall"] == 0.8
    # F1 = 2 * (0.88888... * 0.8) / (0.88888... + 0.8) ~ 0.8421
    assert metrics["f1_score"] == 0.8421
    # FPR = 10 / 100 = 0.1000
    assert metrics["fpr"] == 0.1
    # FNR = 20 / 100 = 0.2000
    assert metrics["fnr"] == 0.2
    assert metrics["detection_time_seconds"] == 15.5


def test_metrics_engine_zero_division():
    metrics = MetricsEngine.calculate_metrics(tp=0, fp=0, fn=0, tn=0, detection_time_seconds=0.0)
    assert metrics["precision"] == 0.0
    assert metrics["recall"] == 0.0
    assert metrics["f1_score"] == 0.0


def test_report_generator_json_and_html(db_session):
    # Create test scan
    scan = Scan(
        id="scan-test-123",
        project_id="proj-test-123",
        status="COMPLETED",
        commit_sha="main",
        files_analyzed=5,
        duration_seconds=12.4
    )
    db_session.add(scan)

    finding = NormalizedFinding(
        id="finding-test-1",
        scan_id=scan.id,
        analyzer_name="Bandit",
        rule_id="B105",
        title="Hardcoded Password Detected",
        description="Password string detected in code",
        severity="HIGH",
        confidence="HIGH",
        file_path="app/test.py",
        start_line=10,
        end_line=10,
        cwe_id="CWE-798"
    )
    db_session.add(finding)
    db_session.commit()

    # JSON report
    json_rep = ReportGeneratorService.generate_json_report(db_session, scan.id)
    assert json_rep["total_findings"] == 1
    assert json_rep["scan"]["id"] == scan.id
    assert json_rep["findings"][0]["cwe_id"] == "CWE-798"

    # HTML report
    html_rep = ReportGeneratorService.generate_html_report(db_session, scan.id)
    assert "Security Analysis Report" in html_rep
    assert "scan-test-123" in html_rep
    assert "CWE-798" in html_rep
    assert "Hardcoded Password Detected" in html_rep
