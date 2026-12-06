from collections.abc import Generator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, col, delete

from app.core.config import settings
from app.core.db import engine, init_db
from app.main import app
from app.models import Event, Item, User
from tests.utils.user import (
    authentication_token_from_email,
    user_authentication_headers,
)
from tests.utils.utils import (
    get_superuser_token_headers,
    random_email,
    random_lower_string,
)


@pytest.fixture(scope="session", autouse=True)
def db() -> Generator[Session]:
    with Session(engine) as session:
        init_db(session)
        yield session
        statement = delete(Item)
        session.execute(statement)
        statement = delete(Event).where(col(Event.is_sample).is_(False))
        session.execute(statement)
        statement = delete(User)
        session.execute(statement)
        session.commit()


@pytest.fixture(scope="module")
def client() -> Generator[TestClient]:
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def superuser_token_headers(client: TestClient) -> dict[str, str]:
    return get_superuser_token_headers(client)


@pytest.fixture(scope="module")
def normal_user_token_headers(client: TestClient, db: Session) -> dict[str, str]:
    return authentication_token_from_email(
        client=client, email=settings.EMAIL_TEST_USER, db=db
    )


@pytest.fixture(scope="module")
def registered_user(client: TestClient) -> dict[str, Any]:
    """注册一个全新普通用户并登录，返回身份信息与请求头，供写接口用例使用。"""
    email = random_email()
    password = random_lower_string()
    full_name = "测试用户"
    response = client.post(
        f"{settings.API_V1_STR}/users/signup",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert response.status_code == 200, response.text
    user = response.json()
    return {
        "id": user["id"],
        "email": email,
        "password": password,
        "full_name": full_name,
        "headers": user_authentication_headers(
            client=client, email=email, password=password
        ),
    }


@pytest.fixture(scope="module")
def user_token_headers(registered_user: dict[str, Any]) -> dict[str, str]:
    return registered_user["headers"]


@pytest.fixture(scope="module")
def other_user_token_headers(client: TestClient) -> dict[str, str]:
    email = random_email()
    password = random_lower_string()
    response = client.post(
        f"{settings.API_V1_STR}/users/signup",
        json={"email": email, "password": password, "full_name": "另一位用户"},
    )
    assert response.status_code == 200, response.text
    return user_authentication_headers(client=client, email=email, password=password)
