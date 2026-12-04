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
            ("SMP-101", "AI Generated (GPT-4)", "Python", "fastapi_auth.py", True, "CWE-798", "HIGH", "Retained Placeholder Credentials"),
            ("SMP-102", "AI Generated (Claude-3)", "JavaScript", "express_query.js", True, "CWE-89", "HIGH", "Unsafe Query String Concatenation"),
            ("SMP-103", "Human Written Benchmark", "TypeScript", "crypto_verify.ts", False, None, None, None),
            ("SMP-104", "AI Generated (Gemini-1.5)", "Python", "remote_client.py", True, "CWE-295", "MEDIUM", "Disabled TLS/SSL Verification"),
            ("SMP-105", "AI Generated (Llama-3)", "Python", "file_processor.py", True, "CWE-502", "HIGH", "Insecure Deserialization via Pickle"),
        ]

        for sid, origin, lang, filename, is_vuln, cwe, sev, pattern in samples_data:
            sample = DatasetSample(
                dataset_id=dataset.id,
                source_origin=origin,
                ai_model=origin if "AI" in origin else "Human Expert",
                language=lang,
                code_content=f"# Ground truth benchmark sample {sid}\\n# Target: {filename}\\n",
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
