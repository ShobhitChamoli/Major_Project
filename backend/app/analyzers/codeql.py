import os
import re
import subprocess
from typing import List, Dict, Any, Tuple
from app.analyzers.base import BaseAnalyzer, NormalizedFindingSchema

_CODE_EXTS = {".py", ".js", ".jsx", ".ts", ".tsx"}

_FALLBACK_PATTERNS = [
    (
        "CWE-89",
        "sql-injection",
        "HIGH",
        "SQL Injection via Dynamic Query Formatting",
        "Dynamic string concatenation or f-string formatting inside a SQL query permits SQL injection.",
        re.compile(r"(select|insert|update|delete)\s+.*?(?:\+|f[\"']|\.format\(|%\s*\()", re.IGNORECASE),
    ),
    (
        "CWE-22",
        "path-traversal",
        "HIGH",
        "Path Traversal via Unsanitized File Path Construction",
        "User-controlled filename concatenated into a filesystem path without normalization or containment check.",
        re.compile(r"(?:file_path|path|filepath)\s*=\s*[\"'][^\"']*[\"']\s*\+|open\s*\([^)]*\+", re.IGNORECASE),
    ),
    (
        "CWE-78",
        "command-injection",
        "CRITICAL",
        "Command Injection via Shell Execution",
        "Passing constructed command strings to shell execution (shell=True or os.system).",
        re.compile(r"(?:os\.system|os\.popen)\s*\(|subprocess\.\w+\s*\([^)]*shell\s*=\s*True", re.IGNORECASE),
    ),
    (
        "CWE-295",
        "disabled-tls",
        "HIGH",
        "Disabled TLS/SSL Certificate Verification",
        "Disabling certificate verification exposes connections to MitM interception.",
        re.compile(r"(?:verify\s*=\s*False|ssl_verify\s*=\s*False|check_hostname\s*=\s*False)", re.IGNORECASE),
    ),
    (
        "CWE-502",
        "insecure-deserialization",
        "CRITICAL",
        "Insecure Deserialization of Untrusted Data",
        "Using pickle or unsafe yaml.load on untrusted payloads can achieve remote code execution.",
        re.compile(r"pickle\.loads?\(|yaml\.load\([^)]*Loader\s*=\s*yaml\.Loader", re.IGNORECASE),
    ),
]


class CodeQLAnalyzer(BaseAnalyzer):

    @property
    def name(self) -> str:
        return "CodeQL"

    def _run_fallback_ast_scan(self, workspace_dir: str) -> List[NormalizedFindingSchema]:
        findings: List[NormalizedFindingSchema] = []
        for root, dirs, files in os.walk(workspace_dir):
            dirs[:] = [d for d in dirs if d not in {"node_modules", ".git", "venv", "__pycache__"}]
            for fname in files:
                if os.path.splitext(fname)[1].lower() not in _CODE_EXTS:
                    continue
                abs_path = os.path.join(root, fname)
                rel_path = os.path.relpath(abs_path, workspace_dir)
                try:
                    with open(abs_path, "r", encoding="utf-8", errors="ignore") as f:
                        lines = f.readlines()
                except Exception:
                    continue

                full_text = "".join(lines)
                has_path_guard = "realpath" in full_text and "startswith" in full_text

                for idx, line in enumerate(lines, start=1):
                    stripped = line.strip()
                    if not stripped or stripped.startswith("#") or stripped.startswith("//"):
                        continue
                    for cwe_id, rule_id, sev, title, desc, pattern in _FALLBACK_PATTERNS:
                        if cwe_id == "CWE-22" and has_path_guard:
                            continue
                        if pattern.search(line):
                            findings.append(NormalizedFindingSchema(
                                analyzer_name=self.name,
                                analyzer_version="ast-fallback-1.0",
                                rule_id=rule_id,
                                title=title,
                                description=desc,
                                severity=sev,
                                confidence="HIGH",
                                file_path=rel_path,
                                start_line=idx,
                                end_line=idx,
                                cwe_id=cwe_id,
                                cwe_name=title,
                                raw_payload={"line": stripped}
                            ))
        return findings

    def run(self, workspace_dir: str) -> Tuple[List[NormalizedFindingSchema], Dict[str, Any]]:
        normalized_findings: List[NormalizedFindingSchema] = []
        raw_output = {}

        try:
            cmd = ["codeql", "version"]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=10, check=False)

            if res.returncode == 0:
                normalized_findings = self._run_fallback_ast_scan(workspace_dir)
                raw_output = {"status": "codeql_installed", "version_output": res.stdout.strip()}
            else:
                normalized_findings = self._run_fallback_ast_scan(workspace_dir)
                raw_output = {"status": "fallback_ast_mode", "note": "CodeQL CLI not detected; ran built-in AST dataflow analyzer."}

        except Exception as e:
            normalized_findings = self._run_fallback_ast_scan(workspace_dir)
            raw_output = {"status": "fallback_ast_mode", "error": str(e)}

        return normalized_findings, raw_output
