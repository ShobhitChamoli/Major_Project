import hashlib
from typing import List, Dict, Any
from app.analyzers.base import NormalizedFindingSchema


class DeduplicationService:

    @staticmethod
    def _compute_finding_hash(finding: NormalizedFindingSchema) -> str:
        """
        Computes a deterministic hash for a normalized finding based on
        file path, line range, and CWE / rule ID.
        """
        key = f"{finding.file_path}:{finding.start_line}:{finding.end_line}:{finding.cwe_id or finding.rule_id}"
        return hashlib.sha256(key.encode("utf-8")).hexdigest()

    @classmethod
    def deduplicate(cls, findings: List[NormalizedFindingSchema]) -> List[NormalizedFindingSchema]:
        """
        Deduplicates a list of findings, preserving scanner provenance.
        """
        seen_hashes = set()
        deduplicated: List[NormalizedFindingSchema] = []

        for finding in findings:
            f_hash = cls._compute_finding_hash(finding)
            if f_hash not in seen_hashes:
                seen_hashes.add(f_hash)
                deduplicated.append(finding)

        return deduplicated
