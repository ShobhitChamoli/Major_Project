import os
import sys
import shutil
import json
import subprocess
from typing import List, Dict, Any, Tuple
from app.analyzers.base import BaseAnalyzer, NormalizedFindingSchema

BANDIT_CWE_MAPPINGS = {
    "B105": ("CWE-798", "Use of Hard-coded Credentials"),
    "B106": ("CWE-798", "Hardcoded Password Function Arg"),
    "B107": ("CWE-798", "Hardcoded Password Default Arg"),
    "B108": ("CWE-377", "Hardcoded Temp File Location"),
    "B608": ("CWE-89", "SQL Injection via Unformatted Query String"),
    "B301": ("CWE-502", "Deserialization of Untrusted Data via Pickle"),
    "B501": ("CWE-295", "Disabled TLS/SSL Certificate Verification"),
    "B102": ("CWE-95", "Exec / Dynamic Code Execution"),
    "B307": ("CWE-95", "Eval / Dynamic Expression Evaluation"),
    "B602": ("CWE-78", "Command Injection via Shell Execution")
}


class BanditAnalyzer(BaseAnalyzer):

    @property
    def name(self) -> str:
        return "Bandit"

    def run(self, workspace_dir: str) -> Tuple[List[NormalizedFindingSchema], Dict[str, Any]]:
        normalized_findings: List[NormalizedFindingSchema] = []
        raw_output = {}

        try:
            bandit_bin = shutil.which("bandit")
            if bandit_bin:
                cmd = [bandit_bin, "-r", workspace_dir, "-f", "json", "-q"]
            else:
                cmd = [sys.executable, "-m", "bandit", "-r", workspace_dir, "-f", "json", "-q"]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=120, check=False)

            if res.stdout:
                try:
                    raw_output = json.loads(res.stdout)
                except Exception:
                    raw_output = {"raw_stdout": res.stdout}

            results = raw_output.get("results", [])
            for item in results:
                test_id = item.get("test_id", "B000")
                test_name = item.get("test_name", "Bandit Security Issue")
                issue_text = item.get("issue_text", "")
                file_path_abs = item.get("filename", "")
                rel_path = os.path.relpath(file_path_abs, workspace_dir) if file_path_abs.startswith(workspace_dir) else file_path_abs

                line_num = item.get("line_number", 1)
                line_range = item.get("line_range", [line_num])
                start_line = line_range[0] if line_range else line_num
                end_line = line_range[-1] if line_range else line_num

                issue_severity = str(item.get("issue_severity", "MEDIUM")).upper()
                issue_confidence = str(item.get("issue_confidence", "MEDIUM")).upper()

                cwe_info = item.get("issue_cwe", {})
                cwe_id = None
                cwe_name = None
                if cwe_info and "id" in cwe_info:
                    cwe_id = f"CWE-{cwe_info['id']}"
                    cwe_name = cwe_info.get("link", f"CWE-{cwe_info['id']}")
                elif test_id in BANDIT_CWE_MAPPINGS:
                    cwe_id, cwe_name = BANDIT_CWE_MAPPINGS[test_id]

                normalized_findings.append(NormalizedFindingSchema(
                    analyzer_name=self.name,
                    analyzer_version="1.7.8",
                    rule_id=test_id,
                    title=f"[{test_id}] {test_name}",
                    description=issue_text,
                    severity=issue_severity,
                    confidence=issue_confidence,
                    file_path=rel_path,
                    start_line=start_line,
                    end_line=end_line,
                    cwe_id=cwe_id,
                    cwe_name=cwe_name,
                    raw_payload=item
                ))

        except Exception as e:
            raw_output = {"error": str(e)}

        return normalized_findings, raw_output
