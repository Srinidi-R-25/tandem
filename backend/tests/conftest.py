"""Shared pytest fixtures for isolated TANDEM backend tests."""

import os
from pathlib import Path
import secrets
import shutil

import pytest
from fastapi.testclient import TestClient

# Configure isolated test environment before importing app modules
TEST_ROOT = Path(__file__).resolve().parent / ".test_runtime"
TEST_ROOT.mkdir(parents=True, exist_ok=True)
TEST_DB_PATH = TEST_ROOT / "test_tandem.db"
TEST_UPLOAD_DIR = TEST_ROOT / "uploads"

os.environ["SECRET_KEY"] = secrets.token_hex(32)
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["UPLOAD_DIR"] = str(TEST_UPLOAD_DIR)
os.environ["MAX_UPLOAD_SIZE_MB"] = "10"
os.environ["ENVIRONMENT"] = "test"
os.environ["COOKIE_SECURE"] = "false"

from app.core.config import get_settings  # noqa: E402
from app.core.database import Base, engine, SessionLocal  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def reset_test_state():
    """Reset SQLite tables and test upload directory before each test."""
    get_settings.cache_clear()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    if TEST_UPLOAD_DIR.exists():
        shutil.rmtree(TEST_UPLOAD_DIR, ignore_errors=True)
    TEST_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    yield

    if TEST_UPLOAD_DIR.exists():
        shutil.rmtree(TEST_UPLOAD_DIR, ignore_errors=True)


@pytest.fixture()
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def second_client():
    with TestClient(app) as test_client:
        yield test_client


def register_and_login(
    client: TestClient,
    full_name: str = "Analyst One",
    username: str = "analyst1",
    email: str = "analyst1@example.com",
    password: str = "CyberSec#2026",
):
    reg_res = client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "username": username,
            "email": email,
            "password": password,
            "confirm_password": password,
        },
    )
    assert reg_res.status_code == 201, reg_res.text

    login_res = client.post(
        "/api/auth/login",
        json={
            "identifier": username,
            "password": password,
            "remember_me": False,
        },
    )
    assert login_res.status_code == 200, login_res.text
    return login_res.json()["user"]
