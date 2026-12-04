import pytest
from app.llm.taxonomy import AIPatternTaxonomyService, AI_INSECURE_PATTERNS
from app.llm.gemini import GeminiProvider
from app.llm.prompts import build_security_review_prompt


def test_ai_pattern_taxonomy():
    # Verify taxonomy contains 20 patterns
    assert len(AI_INSECURE_PATTERNS) >= 20

    patterns = AIPatternTaxonomyService.list_all_patterns()
    assert len(patterns) >= 20

    # Test lookup
    p1 = AIPatternTaxonomyService.get_pattern_by_id("AI_PATTERN_01")
    assert p1["name"] == "Retained Placeholder Credentials"
    assert p1["category"] == "Authentication"

    p2 = AIPatternTaxonomyService.get_pattern_by_id("AI_PATTERN_04")
    assert p2["name"] == "Unsafe Query String Concatenation"
    assert p2["category"] == "Injection"


def test_llm_prompt_building():
    source_code = "query = f'SELECT * FROM users WHERE id = {user_id}'"
    finding_meta = {
        "rule_id": "B608",
        "cwe_id": "CWE-89",
        "title": "SQL Injection",
        "file_path": "db/query.py",
        "start_line": 5,
        "end_line": 5,
        "description": "Possible SQL injection detected"
    }
    prompt = build_security_review_prompt(source_code, finding_meta)
    assert "CWE-89" in prompt
    assert "B608" in prompt
    assert "SELECT * FROM users" in prompt


def test_gemini_fallback_review():
    provider = GeminiProvider()
    source_code = 'DB_PASS = "SuperSecretPassword123!"'
    finding_meta = {
        "rule_id": "B105",
        "cwe_id": "CWE-798",
        "title": "Hardcoded Password",
        "file_path": "config.py",
        "start_line": 1,
        "end_line": 1,
        "description": "Password detected"
    }

    result = provider.review_code_finding(source_code, finding_meta)
    assert result.is_vulnerability is True
    assert result.confidence_score >= 0.8
    assert result.ai_specific_pattern == "Retained Placeholder Credentials"
    assert result.suggested_cwe == "CWE-798"
    assert result.patch_diff is not None
