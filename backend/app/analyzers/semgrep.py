import os
import json
import subprocess
from typing import List, Dict, Any, Tuple
from app.analyzers.base import BaseAnalyzer, NormalizedFindingSchema


class SemgrepAnalyzer(BaseAnalyzer):

    @property
    def name(self) -> str:
        return "Semgrep"

    def run(self, workspace_dir: str) -> Tuple[List[NormalizedFindingSchema], Dict[str, Any]]:
        normalized_findings: List[NormalizedFindingSchema] = []
        raw_output = {}

        try:
            cmd = ["semgrep", "scan", "--config", "auto", "--json", "--quiet", workspace_dir]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=180, check=False)

            if res.stdout:
                try:
                    raw_output = json.loads(res.stdout)
                except Exception:
                    raw_output = {"raw_stdout": res.stdout}

            results = raw_output.get("results", [])
            for item in results:
                check_id = item.get("check_id", "semgrep-rule")
                extra = item.get("extra", {})
                message = extra.get("message", "Semgrep security observation")
                severity_raw = extra.get("severity", "WARNING").upper()

                severity = "MEDIUM"
                if severity_raw == "ERROR":
                    severity = "HIGH"
                elif severity_raw == "INFO":
                    severity = "LOW"
                elif severity_raw == "WARNING":
                    severity = "MEDIUM"

                path_abs = item.get("path", "")
                rel_path = os.path.relpath(path_abs, workspace_dir) if path_abs.startswith(workspace_dir) else path_abs

                start_data = item.get("start", {})
                end_data = item.get("end", {})
                start_line = start_data.get("line", 1)
                end_line = end_data.get("line", start_line)
                start_col = start_data.get("col", None)
                end_col = end_data.get("col", None)

                # Extract CWE from metadata
                metadata = extra.get("metadata", {})
                cwe_raw = metadata.get("cwe", [])
                cwe_id = None
                cwe_name = None
                if cwe_raw:
                    cwe_str = cwe_raw[0] if isinstance(cwe_raw, list) else str(cwe_raw)
                    cwe_id = cwe_str.split(":")[0].strip() if ":" in cwe_str else cwe_str
                    cwe_name = cwe_str

                normalized_findings.append(NormalizedFindingSchema(
                    analyzer_name=self.name,
                    analyzer_version="1.65.0",
                    rule_id=check_id,
                    title=f"[{check_id}] Security Rule Match",
                    description=message,
                    severity=severity,
                    confidence="HIGH",
                    file_path=rel_path,
                    start_line=start_line,
                    end_line=end_line,
                    start_column=start_col,
                    end_column=end_col,
                    cwe_id=cwe_id,
                    cwe_name=cwe_name,
                    raw_payload=item
                ))

        except Exception as e:
            raw_output = {"error": str(e)}

        return normalized_findings, raw_output
