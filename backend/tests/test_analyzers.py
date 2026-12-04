import os
import pytest
from app.analyzers.bandit import BanditAnalyzer
from app.analyzers.semgrep import SemgrepAnalyzer
from app.analyzers.base import NormalizedFindingSchema
from app.services.deduplication_service import DeduplicationService
from app.services.cvss_calculator import CVSS31Calculator
from app.services.cwe_catalog import CWECatalogService


def test_bandit_analyzer_on_vulnerable_code(tmp_path):
    py_file = tmp_path / "vulnerable.py"
    py_file.write_text("password = 'SuperSecretPassword123!'\nimport os\nos.system('ls ' + password)\n")

    analyzer = BanditAnalyzer()
    findings, meta = analyzer.run(str(tmp_path))

    assert len(findings) > 0
    assert any(f.analyzer_name == "Bandit" for f in findings)
    assert any(f.cwe_id == "CWE-798" or "B105" in f.rule_id for f in findings)


def test_deduplication_service():
    f1 = NormalizedFindingSchema(
        analyzer_name="Bandit",
        rule_id="B105",
        title="Hardcoded Password",
        description="Password string detected",
        severity="HIGH",
        confidence="HIGH",
        file_path="app/main.py",
        start_line=14,
        end_line=14,
        cwe_id="CWE-798"
    )

    f2 = NormalizedFindingSchema(
        analyzer_name="Semgrep",
        rule_id="hardcoded-credential",
        title="Hardcoded Credential",
        description="Password string detected",
        severity="HIGH",
        confidence="HIGH",
        file_path="app/main.py",
        start_line=14,
        end_line=14,
        cwe_id="CWE-798"
    )

    dedup = DeduplicationService.deduplicate([f1, f2])
    assert len(dedup) == 1
    assert dedup[0].cwe_id == "CWE-798"


def test_cvss_calculator_and_cwe_catalog():
    score, vector, sev = CVSS31Calculator.estimate_cvss("HIGH", "CWE-798")
    assert score >= 7.0
    assert "CVSS:3.1" in vector
    assert sev == "HIGH"

    cwe_info = CWECatalogService.get_cwe_details("CWE-798")
    assert cwe_info is not None
    assert "Hard-coded Credentials" in cwe_info["name"]
