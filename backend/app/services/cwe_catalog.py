from typing import Dict, Any, Optional

CWE_CATALOG: Dict[str, Dict[str, str]] = {
    "CWE-798": {
        "name": "Use of Hard-coded Credentials",
        "description": "The software contains hard-coded credentials, such as a password or cryptographic key, which can be extracted by an attacker.",
        "category": "Authentication"
    },
    "CWE-89": {
        "name": "Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')",
        "description": "The software constructs all or part of an SQL command using externally-influenced input from an upstream component, but fails to neutralize elements.",
        "category": "Injection"
    },
    "CWE-79": {
        "name": "Improper Neutralization of Input During Web Page Generation ('Cross-site Scripting')",
        "description": "The software does not neutralize or incorrectly neutralizes user-controllable input before placing it in output used as a web page.",
        "category": "Injection"
    },
    "CWE-22": {
        "name": "Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')",
        "description": "The software uses external input to construct a pathname intended to identify a file or directory under a restricted parent directory.",
        "category": "File Handling"
    },
    "CWE-502": {
        "name": "Deserialization of Untrusted Data",
        "description": "The application deserializes untrusted data without sufficiently verifying that the resulting data will be valid.",
        "category": "Deserialization"
    },
    "CWE-95": {
        "name": "Improper Neutralization of Directives in Dynamically Evaluated Code ('Eval Injection')",
        "description": "The software receives input from an upstream component, but does not neutralize directives before dynamically evaluating code.",
        "category": "Code Execution"
    },
    "CWE-295": {
        "name": "Improper Certificate Validation",
        "description": "The software does not validate or incorrectly validates an X.509 certificate, allowing spoofed SSL/TLS connection targets.",
        "category": "Cryptography"
    },
    "CWE-327": {
        "name": "Use of a Broken or Risky Cryptographic Algorithm",
        "description": "The use of a broken or risky cryptographic algorithm is an unnecessary risk that may result in compromised confidentiality.",
        "category": "Cryptography"
    }
}


class CWECatalogService:

    @staticmethod
    def get_cwe_details(cwe_id: str) -> Optional[Dict[str, str]]:
        cwe_clean = cwe_id.upper().strip()
        if not cwe_clean.startswith("CWE-"):
            cwe_clean = f"CWE-{cwe_clean}"
        return CWE_CATALOG.get(cwe_clean)
