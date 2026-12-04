from typing import Dict, Any, Tuple


class CVSS31Calculator:

    SEVERITY_SCORES = {
        "CRITICAL": (9.0, "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", 9.8),
        "HIGH": (7.0, "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N", 7.5),
        "MEDIUM": (4.0, "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N", 5.3),
        "LOW": (0.1, "CVSS:3.1/AV:N/AC:H/PR:L/UI:R/S:U/C:L/I:N/A:N", 3.1),
        "INFO": (0.0, "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:N/A:N", 0.0)
    }

    @classmethod
    def estimate_cvss(cls, severity: str, cwe_id: str = None) -> Tuple[float, str, str]:
        """
        Estimates CVSS v3.1 score, vector, and severity string from finding parameter bounds.
        Returns tuple of (score, vector, severity_rating).
        """
        sev_clean = severity.upper().strip()
        if sev_clean not in cls.SEVERITY_SCORES:
            sev_clean = "MEDIUM"

        _, vector, score = cls.SEVERITY_SCORES[sev_clean]

        # Context adjustments for high-risk CWEs
        if cwe_id in ["CWE-89", "CWE-798", "CWE-78"]:
            if sev_clean in ["HIGH", "MEDIUM"]:
                score = 8.8
                vector = "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N"
                sev_clean = "HIGH"

        return score, vector, sev_clean
