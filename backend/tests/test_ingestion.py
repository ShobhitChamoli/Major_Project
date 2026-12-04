import os
import io
import zipfile
import pytest
from fastapi import HTTPException
from app.security.ingestion_sandbox import IngestionSandboxSecurity
from app.services.language_detection_service import LanguageDetectionService


def test_ssrf_validation():
    # Valid remote URL
    assert IngestionSandboxSecurity.validate_git_url_ssrf("https://github.com/torvalds/linux.git") is True

    # Blocked localhost URL
    with pytest.raises(HTTPException) as exc:
        IngestionSandboxSecurity.validate_git_url_ssrf("http://localhost:8000/repo.git")
    assert "forbidden" in exc.value.detail.lower()

    # Blocked metadata IP
    with pytest.raises(HTTPException) as exc:
        IngestionSandboxSecurity.validate_git_url_ssrf("http://169.254.169.254/latest/meta-data")
    assert "forbidden" in exc.value.detail.lower()


def test_zip_slip_protection(tmp_path):
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w") as zf:
        zf.writestr("../../malicious.py", "print('hacked')")

    tmp_zip_path = tmp_path / "malicious.zip"
    tmp_zip_path.write_bytes(zip_buffer.getvalue())

    dest_dir = tmp_path / "sandbox"
    dest_dir.mkdir()

    with pytest.raises(HTTPException) as exc:
        IngestionSandboxSecurity.sanitize_and_extract_zip(str(tmp_zip_path), str(dest_dir))
    assert "Zip Slip" in exc.value.detail


def test_language_detection(tmp_path):
    py_file = tmp_path / "app.py"
    py_file.write_text("import fastapi\napp = fastapi.FastAPI()\n")

    js_file = tmp_path / "index.js"
    js_file.write_text("const express = require('express');\n")

    analysis = LanguageDetectionService.analyze_workspace(str(tmp_path))
    assert analysis["total_files"] == 2
    assert "Python" in analysis["language_distribution"]
    assert "JavaScript" in analysis["language_distribution"]
    assert "FastAPI" in analysis["detected_frameworks"] or "Express.js" in analysis["detected_frameworks"]
