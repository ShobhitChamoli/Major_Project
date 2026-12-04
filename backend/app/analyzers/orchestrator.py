import concurrent.futures
from typing import List, Dict, Any, Tuple
from app.analyzers.base import BaseAnalyzer, NormalizedFindingSchema
from app.analyzers.bandit import BanditAnalyzer
from app.analyzers.semgrep import SemgrepAnalyzer
from app.analyzers.codeql import CodeQLAnalyzer


class AnalyzerOrchestrator:

    def __init__(self):
        self.analyzers: List[BaseAnalyzer] = [
            BanditAnalyzer(),
            SemgrepAnalyzer(),
            CodeQLAnalyzer()
        ]

    def execute_all(self, workspace_dir: str) -> Tuple[List[NormalizedFindingSchema], Dict[str, Any]]:
        all_findings: List[NormalizedFindingSchema] = []
        raw_runs: Dict[str, Any] = {}

        def run_single(analyzer: BaseAnalyzer):
            return analyzer.name, analyzer.run(workspace_dir)

        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
            future_to_analyzer = {
                executor.submit(run_single, analyzer): analyzer for analyzer in self.analyzers
            }

            for future in concurrent.futures.as_completed(future_to_analyzer):
                analyzer = future_to_analyzer[future]
                try:
                    name, (findings, raw_meta) = future.result()
                    all_findings.extend(findings)
                    raw_runs[name] = {
                        "findings_count": len(findings),
                        "raw_meta": raw_meta
                    }
                except Exception as e:
                    raw_runs[analyzer.name] = {
                        "findings_count": 0,
                        "error": str(e)
                    }

        return all_findings, raw_runs
