def test_register_and_login(client):
    register_payload = {
        "email": "researcher@university.edu",
        "password": "SecurePassword123!",
        "full_name": "Dr. Security Researcher",
        "role": "lead_researcher"
    }

    reg_resp = client.post("/api/v1/auth/register", json=register_payload)
    assert reg_resp.status_code == 201
    token_data = reg_resp.json()
    assert "access_token" in token_data
    assert token_data["user"]["email"] == "researcher@university.edu"

    # Login
    login_payload = {
        "email": "researcher@university.edu",
        "password": "SecurePassword123!"
    }
    login_resp = client.post("/api/v1/auth/login", json=login_payload)
    assert login_resp.status_code == 200
    login_data = login_resp.json()
    assert "access_token" in login_data

    # Test /me endpoint using token
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "researcher@university.edu"
