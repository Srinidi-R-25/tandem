"""Module 01 authentication and authorization integration tests."""

from app.models.user import User


def test_register_success_and_no_password_hash_exposed(client):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Security",
            "username": "alice_sec",
            "email": "Alice@Example.com",
            "password": "StrongPass!2026",
            "confirm_password": "StrongPass!2026",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["username"] == "alice_sec"
    assert data["user"]["email"] == "alice@example.com"
    assert "password_hash" not in data["user"]
    assert "password" not in data["user"]


def test_register_duplicate_email_rejected(client):
    payload = {
        "full_name": "Alice Security",
        "username": "alice1",
        "email": "dup@example.com",
        "password": "StrongPass!2026",
        "confirm_password": "StrongPass!2026",
    }
    assert client.post("/api/auth/register", json=payload).status_code == 201

    payload2 = {**payload, "username": "alice2", "email": "DUP@example.com"}
    res = client.post("/api/auth/register", json=payload2)
    assert res.status_code == 409
    assert "email" in res.json()["detail"].lower()


def test_register_duplicate_username_rejected(client):
    payload = {
        "full_name": "Bob Analyst",
        "username": "bob_net",
        "email": "bob1@example.com",
        "password": "StrongPass!2026",
        "confirm_password": "StrongPass!2026",
    }
    assert client.post("/api/auth/register", json=payload).status_code == 201

    payload2 = {**payload, "username": "BOB_NET", "email": "bob2@example.com"}
    res = client.post("/api/auth/register", json=payload2)
    assert res.status_code == 409
    assert "username" in res.json()["detail"].lower()


def test_register_password_validation(client):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Weak User",
            "username": "weakuser",
            "email": "weak@example.com",
            "password": "weak",
            "confirm_password": "weak",
        },
    )
    assert res.status_code == 422

    res_mismatch = client.post(
        "/api/auth/register",
        json={
            "full_name": "Mismatch User",
            "username": "mismatch1",
            "email": "mismatch@example.com",
            "password": "StrongPass!2026",
            "confirm_password": "DifferentPass!2026",
        },
    )
    assert res_mismatch.status_code == 422


def test_login_with_username_and_email_and_cookie_auth(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Charlie Ops",
            "username": "charlie_ops",
            "email": "charlie@example.com",
            "password": "StrongPass!2026",
            "confirm_password": "StrongPass!2026",
        },
    )

    login_res = client.post(
        "/api/auth/login",
        json={"identifier": "charlie@example.com", "password": "StrongPass!2026", "remember_me": True},
    )
    assert login_res.status_code == 200
    assert "tandem_access_token" in login_res.cookies

    me_res = client.get("/api/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["username"] == "charlie_ops"
    assert "password_hash" not in me_res.json()


def test_login_invalid_password_rejected(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Dana Sec",
            "username": "dana_sec",
            "email": "dana@example.com",
            "password": "StrongPass!2026",
            "confirm_password": "StrongPass!2026",
        },
    )
    res = client.post(
        "/api/auth/login",
        json={"identifier": "dana_sec", "password": "WrongPassword!1"},
    )
    assert res.status_code == 401


def test_inactive_user_rejected(client, db_session):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Inactive User",
            "username": "inactive_u",
            "email": "inactive@example.com",
            "password": "StrongPass!2026",
            "confirm_password": "StrongPass!2026",
        },
    )
    user = db_session.query(User).filter(User.username == "inactive_u").first()
    user.is_active = False
    db_session.commit()

    res = client.post(
        "/api/auth/login",
        json={"identifier": "inactive_u", "password": "StrongPass!2026"},
    )
    assert res.status_code == 403


def test_protected_routes_reject_unauthenticated_and_invalid_tokens(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/datasets").status_code == 401
    assert client.get("/api/dashboard/summary").status_code == 401

    res = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert res.status_code == 401


def test_logout_clears_cookie_and_revokes_token(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Eve Analyst",
            "username": "eve_analyst",
            "email": "eve@example.com",
            "password": "StrongPass!2026",
            "confirm_password": "StrongPass!2026",
        },
    )
    login_res = client.post(
        "/api/auth/login",
        json={"identifier": "eve_analyst", "password": "StrongPass!2026"},
    )
    captured_token = login_res.cookies.get("tandem_access_token")
    assert captured_token

    assert client.get("/api/auth/me").status_code == 200

    logout_res = client.post("/api/auth/logout")
    assert logout_res.status_code == 200

    # Cookie cleared in client jar
    assert client.get("/api/auth/me").status_code == 401

    # Replaying the captured pre-logout token must also fail because JTI is revoked in DB
    replay_res = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {captured_token}"},
    )
    assert replay_res.status_code == 401
