from typing import Dict, Any, List

AI_INSECURE_PATTERNS: Dict[str, Dict[str, str]] = {
    "AI_PATTERN_01": {
        "name": "Retained Placeholder Credentials",
        "category": "Authentication",
        "description": "Hard-coded credentials or boilerplate placeholder secrets ('SuperSecretKey123', 'admin:admin') generated in AI code snippets and retained in production code."
    },
    "AI_PATTERN_02": {
        "name": "Disabled TLS/SSL Certificate Verification",
        "category": "Cryptography",
        "description": "Disabling TLS verification (`verify=False` or `ssl_verify=False`) generated in AI API client boilerplates."
    },
    "AI_PATTERN_03": {
        "name": "Overly Permissive CORS Configuration",
        "category": "Web Security",
        "description": "Wildcard origin CORS configuration (`allow_origins=['*']`) generated as default in AI API server templates."
    },
    "AI_PATTERN_04": {
        "name": "Unsafe Query String Concatenation",
        "category": "Injection",
        "description": "SQL or database query string formatting via f-strings or string addition generated in tutorial-style AI code."
    },
    "AI_PATTERN_05": {
        "name": "Insecure Deserialization of Untrusted Data",
        "category": "Deserialization",
        "description": "Unsafe use of `pickle.loads()` or `yaml.load()` generated for data parsing tasks."
    },
    "AI_PATTERN_06": {
        "name": "Command Injection via Shell Execution",
        "category": "Code Execution",
        "description": "Passing user input directly to `os.system()` or `subprocess.run(shell=True)`."
    },
    "AI_PATTERN_07": {
        "name": "Missing Error Handling around Security-Sensitive APIs",
        "category": "Error Handling",
        "description": "Bare try/except blocks or swallowed exceptions around cryptographic operations and permission checks."
    },
    "AI_PATTERN_08": {
        "name": "Insecure Temporary File Generation",
        "category": "File Handling",
        "description": "Creating temporary files in predictable locations (`/tmp/file.txt`) without secure access controls."
    },
    "AI_PATTERN_09": {
        "name": "Deprecated Cryptographic API Usage",
        "category": "Cryptography",
        "description": "Using deprecated or weak algorithms (MD5, SHA-1, DES) generated from outdated training data."
    },
    "AI_PATTERN_10": {
        "name": "Missing Authorization & RBAC Checks",
        "category": "Authorization",
        "description": "API route handlers generated without validating user authorization or resource ownership."
    },
    "AI_PATTERN_11": {
        "name": "Hardcoded JWT Secret or Weak Salt",
        "category": "Authentication",
        "description": "Using static weak secret strings ('secret', 'my-jwt-token-key') in JWT encoding."
    },
    "AI_PATTERN_12": {
        "name": "Sensitive Data Exposure in Logs",
        "category": "Information Disclosure",
        "description": "Directly logging raw request bodies, credentials, tokens, or PII via standard loggers."
    },
    "AI_PATTERN_13": {
        "name": "Missing Rate Limiting on Auth/Reset Endpoints",
        "category": "Denial of Service",
        "description": "Omitting throttling or rate limits on login, registration, and OTP verification endpoints."
    },
    "AI_PATTERN_14": {
        "name": "Insecure Direct Object Reference (IDOR)",
        "category": "Authorization",
        "description": "Fetching or mutating database entities using user-supplied primary keys without tenant checks."
    },
    "AI_PATTERN_15": {
        "name": "Unvalidated Redirects and Forwards",
        "category": "Web Security",
        "description": "Redirecting users to arbitrary URLs provided in query parameters without domain validation."
    },
    "AI_PATTERN_16": {
        "name": "Path Traversal via Unsanitized File Paths",
        "category": "File Handling",
        "description": "Concatenating user input with base directories allowing `../` directory traversal."
    },
    "AI_PATTERN_17": {
        "name": "Server-Side Request Forgery (SSRF) in Fetch Routines",
        "category": "Network Security",
        "description": "Sending HTTP requests to user-supplied endpoints without validating target IP and private subnet filters."
    },
    "AI_PATTERN_18": {
        "name": "Missing CSRF Protection on Mutating Requests",
        "category": "Web Security",
        "description": "State-changing POST/PUT endpoints accepting session cookies without anti-CSRF token verification."
    },
    "AI_PATTERN_19": {
        "name": "Cross-Site Scripting (XSS) via Raw Markup Rendering",
        "category": "Injection",
        "description": "Rendering unsanitized user strings with `dangerouslySetInnerHTML` or `Markup` wrappers."
    },
    "AI_PATTERN_20": {
        "name": "Cryptographically Weak Pseudo-Random Number Generation",
        "category": "Cryptography",
        "description": "Using Python `random` standard library instead of `secrets` for security tokens, salts, or passwords."
    }
}


class AIPatternTaxonomyService:

    @staticmethod
    def get_pattern_by_id(pattern_id: str) -> Dict[str, str]:
        return AI_INSECURE_PATTERNS.get(pattern_id, {
            "name": "General AI Insecure Pattern",
            "category": "General",
            "description": "Identified recurring insecure pattern in AI-generated code."
        })

    @staticmethod
    def list_all_patterns() -> List[Dict[str, str]]:
        return [{"id": k, **v} for k, v in AI_INSECURE_PATTERNS.items()]
