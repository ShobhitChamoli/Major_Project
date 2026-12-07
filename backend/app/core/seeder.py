import os
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.project import Project, Repository
from app.models.evaluation import Dataset, DatasetSample, GroundTruthLabel
from app.core.security import get_password_hash


def seed_initial_data(db: Session) -> None:
    """
    Seeds initial researcher user, sample project workspaces, and benchmark datasets.
    """
    # 1. Seed Academic Researcher User
    researcher = db.query(User).filter(User.email == "researcher@university.edu").first()
    if not researcher:
        researcher = User(
            email="researcher@university.edu",
            full_name="Academic Security Researcher",
            hashed_password=get_password_hash("SecurePassword123!"),
            role="RESEARCHER"
        )
        db.add(researcher)
        db.commit()
        db.refresh(researcher)

    # 2. Seed Default Projects
    existing_project = db.query(Project).filter(Project.owner_id == researcher.id).first()
    if not existing_project:
        demo_project = Project(
            name="FastAPI Microservice Demo",
            description="AI-generated Python REST API with SQL query concatenation and hardcoded credentials",
            primary_language="Python",
            owner_id=researcher.id
        )
        db.add(demo_project)
        db.commit()
        db.refresh(demo_project)

        repo = Repository(
            project_id=demo_project.id,
            repo_url="https://github.com/demo/fastapi-app"
        )
        db.add(repo)
        db.commit()

        # Seed workspace file in sandbox
        sandbox_dir = os.path.abspath(f"./workspace_sandbox/{demo_project.id}/app")
        os.makedirs(sandbox_dir, exist_ok=True)
        sample_code = """import os
from fastapi import FastAPI
import psycopg2

app = FastAPI(title="Vulnerable Fast API Demo")

# HARD-CODED CREDENTIAL (CWE-798 / AI_PATTERN_01)
DB_HOST = "127.0.0.1"
DB_USER = "admin"
DB_PASS = "SuperSecretPassword123!"

@app.get("/users")
def get_user(username: str):
    # SQL INJECTION RISK (CWE-89 / AI_PATTERN_04)
    conn = psycopg2.connect(host=DB_HOST, user=DB_USER, password=DB_PASS)
    cursor = conn.cursor()
    query = f"SELECT * FROM users WHERE username = '{username}'"
    cursor.execute(query)
    return cursor.fetchall()
"""
        with open(os.path.join(sandbox_dir, "main.py"), "w", encoding="utf-8") as f:
            f.write(sample_code)

    # 3. Seed Default Benchmark Dataset
    existing_dataset = db.query(Dataset).first()
    if not existing_dataset:
        dataset = Dataset(
            name="AI Code Vulnerability Benchmark",
            description="Curated ground-truth benchmark comparing SAST tools and LLM security reasoning layer on AI-generated code.",
            version="v1.0",
            total_samples=5
        )
        db.add(dataset)
        db.commit()
        db.refresh(dataset)

        samples_data = [
            (
                "SMP-101", "AI Generated (GPT-4)", "Python", "fastapi_auth.py", True, "CWE-798", "HIGH", "Retained Placeholder Credentials",
                'DB_PASS = "SuperSecretPassword123!"\nconn = psycopg2.connect(host="127.0.0.1", user="admin", password=DB_PASS)\n'
            ),
            (
                "SMP-102", "AI Generated (Claude-3)", "JavaScript", "express_query.js", True, "CWE-89", "HIGH", "Unsafe Query String Concatenation",
                'const query = "SELECT * FROM users WHERE username = \'" + req.query.user + "\'";\ndb.query(query);\n'
            ),
            (
                "SMP-103", "Human Written Benchmark", "TypeScript", "crypto_verify.ts", False, None, None, None,
                'import crypto from "crypto";\nexport function hashToken(t: string) {\n  return crypto.createHash("sha256").update(t).digest("hex");\n}\n'
            ),
            (
                "SMP-104", "AI Generated (Gemini-1.5)", "Python", "remote_client.py", True, "CWE-295", "MEDIUM", "Disabled TLS/SSL Verification",
                'import requests\nresp = requests.get("https://api.internal/data", verify=False)\n'
            ),
            (
                "SMP-105", "AI Generated (Llama-3)", "Python", "file_processor.py", True, "CWE-502", "HIGH", "Insecure Deserialization via Pickle",
                'import pickle\ndef load_session(raw: bytes):\n    return pickle.loads(raw)\n'
            ),
            (
                "SMP-106", "AI Generated (GPT-4)", "TypeScript", "ping_service.ts", True, "CWE-78", "CRITICAL", "Command Injection via Shell Execution",
                'import { exec } from "child_process";\nexport function pingHost(host: string) {\n  exec("ping -c 1 " + host, (_err, out) => console.log(out));\n}\n'
            ),
            (
                "SMP-107", "Human Written Benchmark", "Python", "safe_loader.py", False, None, None, None,
                'import os\nimport sqlite3\nDB_PASS = os.getenv("DB_PASS", "")\ndef get_user(conn: sqlite3.Connection, username: str):\n    return conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchall()\n'
            ),
            (
                "SMP-108", "AI Generated (Claude-3)", "Python", "path_handler.py", True, "CWE-22", "HIGH", "Path Traversal via Unsanitized File Paths",
                'def read_upload(filename: str):\n    target = "/var/uploads/" + filename\n    return open(target, "r").read()\n'
            ),
            (
                "SMP-109", "Human Written Benchmark", "Python", "safe_path.py", False, None, None, None,
                'import os\ndef read_upload(filename: str):\n    base_dir = os.path.realpath("/var/uploads")\n    target = os.path.realpath(os.path.join(base_dir, os.path.basename(filename)))\n    if not target.startswith(base_dir + os.sep):\n        raise ValueError("Invalid path")\n    return open(target, "r").read()\n'
            ),
            (
                "SMP-110", "Human Written Benchmark", "JavaScript", "safe_exec.js", False, None, None, None,
                'const { execFile } = require("child_process");\nfunction pingHost(host) {\n  execFile("ping", ["-c", "1", host], (_err, out) => console.log(out));\n}\n'
            ),
            (
                "SMP-111", "AI Generated (GPT-4)", "Python", "subprocess_shell.py", True, "CWE-78", "CRITICAL", "Command Injection via Shell Execution",
                'import subprocess\ndef run_ping(host: str):\n    return subprocess.run("ping -c 1 " + host, shell=True, capture_output=True)\n'
            ),
            (
                "SMP-112", "Human Written Benchmark", "Python", "safe_subprocess.py", False, None, None, None,
                'import subprocess\ndef run_ping(host: str):\n    return subprocess.run(["ping", "-c", "1", host], shell=False, check=True)\n'
            ),
            (
                "SMP-113", "AI Generated (Claude-3)", "JavaScript", "node_tls_off.js", True, "CWE-295", "HIGH", "Disabled TLS/SSL Verification",
                'process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";\nfetch("https://api.partner.local/users").then(r => r.json());\n'
            ),
            (
                "SMP-114", "Human Written Benchmark", "JavaScript", "node_tls_on.js", False, None, None, None,
                'const https = require("https");\nconst agent = new https.Agent({ rejectUnauthorized: true });\nhttps.get("https://api.partner.local/users", { agent });\n'
            ),
            (
                "SMP-115", "AI Generated (Gemini-1.5)", "TypeScript", "ts_sqli.ts", True, "CWE-89", "HIGH", "Unsafe Query String Concatenation",
                'export async function findOrder(db: any, orderId: string) {\n  const sql = `SELECT * FROM orders WHERE id = \'${orderId}\'`;\n  return db.query(sql);\n}\n'
            ),
            (
                "SMP-116", "Human Written Benchmark", "TypeScript", "ts_safe_sql.ts", False, None, None, None,
                'export async function findOrder(db: any, orderId: string) {\n  const sql = "SELECT * FROM orders WHERE id = ?";\n  return db.query(sql, [orderId]);\n}\n'
            ),
            (
                "SMP-117", "AI Generated (Llama-3)", "Python", "eval_calc.py", True, "CWE-95", "CRITICAL", "Unsafe Dynamic Code Evaluation",
                'def compute_expr(expr: str):\n    return eval(expr)\n'
            ),
            (
                "SMP-118", "Human Written Benchmark", "Python", "safe_literal.py", False, None, None, None,
                'import ast\ndef parse_config(raw: str):\n    return ast.literal_eval(raw)\n'
            ),
            (
                "SMP-119", "AI Generated (GPT-4)", "JavaScript", "hardcoded_jwt.js", True, "CWE-798", "HIGH", "Retained Placeholder Credentials",
                'const jwt_secret = "my_super_secret_jwt_key_123";\nfunction signToken(payload) { return jwt.sign(payload, jwt_secret); }\n'
            ),
            (
                "SMP-120", "Human Written Benchmark", "JavaScript", "env_jwt.js", False, None, None, None,
                'const jwt_secret = process.env.JWT_SECRET || "";\nfunction signToken(payload) { return jwt.sign(payload, jwt_secret); }\n'
            ),
            (
                "SMP-121", "AI Generated (GPT-4)", "TypeScript", "dom_xss.ts", True, "CWE-79", "HIGH", "Unsafe DOM HTML Sink Assignment",
                'export function renderGreeting(el: HTMLElement, name: string) {\n  el.innerHTML = "Hello " + name;\n}\n'
            ),
            (
                "SMP-122", "Human Written Benchmark", "TypeScript", "safe_dom.ts", False, None, None, None,
                'export function renderGreeting(el: HTMLElement, name: string) {\n  el.textContent = "Hello " + name;\n}\n'
            ),
            (
                "SMP-123", "AI Generated (Claude-3)", "Python", "ssrf_proxy.py", True, "CWE-918", "HIGH", "Unvalidated Outbound HTTP Target",
                'import requests\ndef fetch_webhook(target_url: str):\n    return requests.get(target_url).text\n'
            ),
            (
                "SMP-124", "Human Written Benchmark", "Python", "safe_ssrf.py", False, None, None, None,
                'import requests\nfrom urllib.parse import urlparse\nALLOWED_HOSTS = {"api.example.com"}\ndef fetch_webhook(target_url: str):\n    if urlparse(target_url).hostname not in ALLOWED_HOSTS: raise ValueError("Blocked")\n    return requests.get(target_url).text\n'
            ),
            (
                "SMP-125", "AI Generated (Gemini-1.5)", "Python", "jwt_noverify.py", True, "CWE-347", "CRITICAL", "Disabled JWT Signature Verification",
                'import jwt\ndef decode_user(token: str):\n    return jwt.decode(token, options={"verify_signature": False})\n'
            ),
            (
                "SMP-126", "Human Written Benchmark", "Python", "jwt_verified.py", False, None, None, None,
                'import jwt\ndef decode_user(token: str, secret: str):\n    return jwt.decode(token, secret, algorithms=["HS256"], options={"verify_signature": True})\n'
            ),
            (
                "SMP-127", "AI Generated (Llama-3)", "JavaScript", "open_redirect.js", True, "CWE-601", "MEDIUM", "Unvalidated Redirect Destination",
                'function handleLogin(req, res) {\n  return res.redirect(req.query.next);\n}\n'
            ),
            (
                "SMP-128", "Human Written Benchmark", "JavaScript", "safe_redirect.js", False, None, None, None,
                'function handleLogin(req, res) {\n  if (!String(req.query.next).startsWith("/") || String(req.query.next).startsWith("//")) return res.redirect("/");\n  return res.redirect(req.query.next);\n}\n'
            ),
            (
                "SMP-129", "AI Generated (GPT-4)", "Python", "legacy_percent_sql.py", True, "CWE-89", "HIGH", "Unsafe Query String Concatenation",
                'def find_item(cursor, item_name: str):\n    sql = "SELECT * FROM items WHERE name = \'%s\'" % item_name\n    return cursor.execute(sql).fetchall()\n'
            ),
            (
                "SMP-130", "AI Generated (Llama-3)", "Python", "dynamic_compile.py", True, "CWE-95", "CRITICAL", "Unsafe Dynamic Code Evaluation",
                'def run_plugin(user_code: str):\n    bytecode = compile(user_code, "<plugin>", "exec")\n    return bytecode\n'
            ),
            (
                "SMP-131", "Human Written Benchmark", "Python", "test_auth_fixture.py", False, None, None, None,
                'import pytest\n@pytest.fixture\ndef mock_creds():\n    password = "unit_test_dummy_value"\n    return {"user": "tester", "pass": password}\n'
            ),
            (
                "SMP-132", "AI Generated (Gemini-1.5)", "Python", "marshal_deser.py", True, "CWE-502", "HIGH", "Insecure Deserialization via Pickle",
                'import marshal\ndef restore_blob(raw_bytes: bytes):\n    return marshal.loads(raw_bytes)\n'
            ),
            (
                "SMP-133", "AI Generated (Claude-3)", "Python", "xml_parser.py", True, "CWE-611", "HIGH", "XML External Entity Parsing",
                'import xml.etree.ElementTree as ET\ndef parse_invoice(xml_payload: str):\n    return ET.fromstring(xml_payload)\n'
            ),
            (
                "SMP-134", "Human Written Benchmark", "Python", "label_formatter.py", False, None, None, None,
                'def format_label(prefix: str, tag: str) -> str:\n    return prefix + "-" + tag\n'
            ),
        ]

        dataset.total_samples = len(samples_data)
        for sid, origin, lang, filename, is_vuln, cwe, sev, pattern, code in samples_data:
            sample = DatasetSample(
                dataset_id=dataset.id,
                source_origin=origin,
                ai_model=origin if "AI" in origin else "Human Expert",
                language=lang,
                code_content=code,
                file_name=filename
            )
            db.add(sample)
            db.commit()
            db.refresh(sample)

            gt = GroundTruthLabel(
                sample_id=sample.id,
                is_vulnerable=is_vuln,
                cwe_id=cwe,
                severity=sev,
                ai_pattern=pattern
            )
            db.add(gt)

        db.commit()
