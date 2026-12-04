from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional, Tuple
from pydantic import BaseModel, ConfigDict


class NormalizedFindingSchema(BaseModel):
    analyzer_name: str
    analyzer_version: str = "1.0.0"
    rule_id: str
    title: str
    description: str
    severity: str        # CRITICAL, HIGH, MEDIUM, LOW, INFO
    confidence: str      # HIGH, MEDIUM, LOW
    file_path: str
    start_line: int
    end_line: int
    start_column: Optional[int] = None
    end_column: Optional[int] = None
    cwe_id: Optional[str] = None
    cwe_name: Optional[str] = None
    raw_payload: Dict[str, Any] = {}

    model_config = ConfigDict(from_attributes=True)


class BaseAnalyzer(ABC):

    @property
    @abstractmethod
    def name(self) -> str:
        """Name of the analyzer (e.g. Bandit, Semgrep, CodeQL)"""
        pass

    @abstractmethod
    def run(self, workspace_dir: str) -> Tuple[List[NormalizedFindingSchema], Dict[str, Any]]:
        """
        Executes analyzer on target workspace.
        Returns tuple of (list of normalized findings, raw execution metadata).
        """
        pass
