import pytest
from app.models.scan import Scan
from app.models.finding import NormalizedFinding


def test_projects_crud_api(client):
    # Register and login
    user_payload = {
        "email": "lead@research.org",
        "password": "Password123!",
        "full_name": "Project Lead",
        "role": "lead_researcher"
    }
    reg_resp = client.post("/api/v1/auth/register", json=user_payload)
    token = reg_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create project
    create_payload = {
        "name": "Secured Service",
        "description": "Critical security pipeline",
        "source_type": "git",
        "source_url": "https://github.com/example/secured-service.git",
        "default_branch": "main"
    }
    create_resp = client.post("/api/v1/projects/", json=create_payload, headers=headers)
    assert create_resp.status_code == 201
    proj_data = create_resp.json()
    assert proj_data["name"] == "Secured Service"
    proj_id = proj_data["id"]

    # List projects
    list_resp = client.get("/api/v1/projects/", headers=headers)
    assert list_resp.status_code == 200
    projects = list_resp.json()
    assert len(projects) >= 1
    assert any(p["id"] == proj_id for p in projects)

    # Get single project
    get_resp = client.get(f"/api/v1/projects/{proj_id}", headers=headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["name"] == "Secured Service"


def test_reports_api(client, db_session):
    # Register user
    user_payload = {
        "email": "auditor@audit.org",
        "password": "Password123!",
        "full_name": "Security Auditor",
        "role": "auditor"
    }
    reg_resp = client.post("/api/v1/auth/register", json=user_payload)
    token = reg_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Add scan directly to db
    # Add scan directly to db
    scan = Scan(
        id="scan-audit-001",
        project_id="proj-audit-001",
        status="COMPLETED",
        commit_sha="main",
        files_analyzed=8,
        duration_seconds=5.2
    )
    db_session.add(scan)
    db_session.commit()

    # Get JSON report
    resp_json = client.get(f"/api/v1/scans/{scan.id}/report/json", headers=headers)
    assert resp_json.status_code == 200
    assert resp_json.json()["scan"]["id"] == "scan-audit-001"

    # Get HTML report
    resp_html = client.get(f"/api/v1/scans/{scan.id}/report/html", headers=headers)
    assert resp_html.status_code == 200
    assert "text/html" in resp_html.headers["content-type"]
    assert "Security Analysis Report" in resp_html.text

    # 404 for non-existent scan
    resp_404 = client.get("/api/v1/scans/non-existent-scan/report/json", headers=headers)
    assert resp_404.status_code == 404


def test_reviews_triage_api(client, db_session):
    # Register user
    user_payload = {
        "email": "triage@team.org",
        "password": "Password123!",
        "full_name": "Triage Lead",
        "role": "security_engineer"
    }
    reg_resp = client.post("/api/v1/auth/register", json=user_payload)
    token = reg_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Add parent scan
    scan = Scan(
        id="scan-triage-1",
        project_id="proj-triage-1",
        status="COMPLETED",
        commit_sha="main"
    )
    db_session.add(scan)

    # Add finding
    finding = NormalizedFinding(
        id="finding-triage-1",
        scan_id=scan.id,
        analyzer_name="Bandit",
        rule_id="B105",
        title="Hardcoded Password",
        description="Password in plaintext",
        severity="HIGH",
        confidence="HIGH",
        file_path="src/auth.py",
        start_line=22,
        end_line=22,
        status="UNTRIAGED"
    )
    db_session.add(finding)
    db_session.commit()

    # Post triage decision
    triage_payload = {
        "new_status": "CONFIRMED",
        "comment": "Confirmed retained credential in source file."
    }
    triage_resp = client.post(
        f"/api/v1/findings/{finding.id}/review",
        json=triage_payload,
        headers=headers
    )
    assert triage_resp.status_code == 200
    assert triage_resp.json()["status"] == "CONFIRMED"

    # Get audit trail
    audit_resp = client.get(f"/api/v1/findings/{finding.id}/decisions", headers=headers)
    assert audit_resp.status_code == 200
    trail = audit_resp.json()
    assert len(trail) >= 1
    assert trail[0]["new_status"] == "CONFIRMED"
    assert "retained credential" in trail[0]["comment"]


def test_delete_project_and_list_all_scans(client):
    headers = {"Authorization": "Bearer demo-researcher-token"}

    # Create temporary project
    proj_resp = client.post("/api/v1/projects/", json={
        "name": "Temp Project To Delete",
        "description": "For deletion test",
        "primary_language": "Python"
    }, headers=headers)
    assert proj_resp.status_code == 201
    temp_id = proj_resp.json()["id"]

    # Delete project
    del_resp = client.delete(f"/api/v1/projects/{temp_id}", headers=headers)
    assert del_resp.status_code == 204

    # Confirm 404 after deletion
    get_resp = client.get(f"/api/v1/projects/{temp_id}", headers=headers)
    assert get_resp.status_code == 404

    # List all scans
    scans_resp = client.get("/api/v1/scans", headers=headers)
    assert scans_resp.status_code == 200
    assert isinstance(scans_resp.json(), list)


def test_datasets_and_experiments_api(client):
    headers = {"Authorization": "Bearer demo-researcher-token"}

    # List datasets
    ds_resp = client.get("/api/v1/datasets", headers=headers)
    assert ds_resp.status_code == 200
    datasets = ds_resp.json()
    assert len(datasets) >= 1
    ds_id = datasets[0]["id"]

    # List samples
    samples_resp = client.get(f"/api/v1/datasets/{ds_id}/samples", headers=headers)
    assert samples_resp.status_code == 200
    assert isinstance(samples_resp.json(), list)

    # Add sample to dataset
    add_resp = client.post(f"/api/v1/datasets/{ds_id}/samples", json={
        "source_origin": "AI Generated (GPT-4)",
        "language": "Python",
        "file_name": "test_sqli.py",
        "is_vulnerable": True,
        "cwe_id": "CWE-89",
        "severity": "HIGH",
        "ai_pattern": "Unsafe Query String Concatenation"
    }, headers=headers)
    assert add_resp.status_code == 201
    assert add_resp.json()["file_name"] == "test_sqli.py"

    # Run experiment
    exp_resp = client.post("/api/v1/experiments/run?name=Test%20Run", headers=headers)
    assert exp_resp.status_code == 201
    exp_data = exp_resp.json()
    assert "results" in exp_data
    assert len(exp_data["results"]) == 4

    # List experiments
    list_exp = client.get("/api/v1/experiments", headers=headers)
    assert list_exp.status_code == 200
    assert len(list_exp.json()) >= 1
