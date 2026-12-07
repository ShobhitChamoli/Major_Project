import math
from typing import Dict, Tuple


class CVSS31Calculator:

    _AV = {"N": 0.85, "A": 0.62, "L": 0.55, "P": 0.20}
    _AC = {"L": 0.77, "H": 0.44}
    _PR_U = {"N": 0.85, "L": 0.62, "H": 0.27}
    _PR_C = {"N": 0.85, "L": 0.68, "H": 0.50}
    _UI = {"N": 0.85, "R": 0.62}
    _CIA = {"N": 0.0, "L": 0.22, "H": 0.56}

    SEVERITY_VECTORS: Dict[str, str] = {
        "CRITICAL": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
        "HIGH": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N",
        "MEDIUM": "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N",
        "LOW": "CVSS:3.1/AV:N/AC:H/PR:L/UI:R/S:U/C:L/I:N/A:N",
        "INFO": "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:N",
    }

    @staticmethod
    def _roundup(val: float) -> float:
        int_input = round(val * 100000)
        if int_input % 10000 == 0:
            return int_input / 100000.0
        return (math.floor(int_input / 10000) + 1) / 10.0

    @classmethod
    def calculate_base_score(cls, vector: str) -> Tuple[float, str]:
        """
        Computes the exact CVSS v3.1 Base Score and Qualitative Severity Rating
        from a CVSS:3.1 vector string per the FIRST.org specification.
        """
        parts: Dict[str, str] = {}
        for token in vector.split("/"):
            if ":" in token:
                k, v = token.split(":", 1)
                parts[k] = v

        scope = parts.get("S", "U")
        av = cls._AV[parts.get("AV", "N")]
        ac = cls._AC[parts.get("AC", "L")]
        pr_map = cls._PR_C if scope == "C" else cls._PR_U
        pr = pr_map[parts.get("PR", "N")]
        ui = cls._UI[parts.get("UI", "N")]
        c = cls._CIA[parts.get("C", "N")]
        i = cls._CIA[parts.get("I", "N")]
        a = cls._CIA[parts.get("A", "N")]

        iss = 1.0 - ((1.0 - c) * (1.0 - i) * (1.0 - a))
        if iss <= 0.0:
            return 0.0, "NONE"

        if scope == "U":
            impact = 6.42 * iss
        else:
            impact = 7.52 * (iss - 0.029) - 3.25 * ((iss - 0.02) ** 15)

        if impact <= 0.0:
            return 0.0, "NONE"

        exploitability = 8.22 * av * ac * pr * ui
        raw = min(impact + exploitability, 10.0) if scope == "U" else min(1.08 * (impact + exploitability), 10.0)
        score = cls._roundup(raw)

        if score == 0.0:
            rating = "NONE"
        elif score <= 3.9:
            rating = "LOW"
        elif score <= 6.9:
            rating = "MEDIUM"
        elif score <= 8.9:
            rating = "HIGH"
        else:
            rating = "CRITICAL"

        return score, rating

    @classmethod
    def estimate_cvss(cls, severity: str, cwe_id: str = None) -> Tuple[float, str, str]:
        """
        Derives a CVSS v3.1 vector from severity/CWE context and computes the exact
        CVSS v3.1 base score and rating using the FIRST.org formula.
        """
        sev_clean = severity.upper().strip()
        if sev_clean not in cls.SEVERITY_VECTORS:
            sev_clean = "MEDIUM"

        vector = cls.SEVERITY_VECTORS[sev_clean]

        # Context adjustments for high-risk CWEs (Confidentiality + Integrity High, PR:L -> 8.1 HIGH)
        if cwe_id in ["CWE-89", "CWE-798", "CWE-78"] and sev_clean in ["HIGH", "MEDIUM"]:
            vector = "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N"

        score, rating = cls.calculate_base_score(vector)
        return score, vector, rating
