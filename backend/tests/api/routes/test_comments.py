from typing import Any

from fastapi.testclient import TestClient

from app.core.config import settings
from tests.utils.event import create_random_event


def test_create_comment_empty_content(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    event = create_random_event(client, user_token_headers)
    response = client.post(
        f"{settings.API_V1_STR}/events/{event['id']}/comments/",
        json={"content": "   "},
        headers=user_token_headers,
    )
    assert response.status_code == 422


def test_create_comment_success(
    client: TestClient,
    user_token_headers: dict[str, str],
    registered_user: dict[str, Any],
) -> None:
    event = create_random_event(client, user_token_headers)
    comments_url = f"{settings.API_V1_STR}/events/{event['id']}/comments/"
    payload = {"content": "材料要学院盖章，别忘带学生证。"}
    response = client.post(comments_url, json=payload, headers=user_token_headers)
    assert response.status_code == 201
    content = response.json()
    assert content["event_id"] == event["id"]
    assert content["content"] == payload["content"]
    # 昵称与账号由服务端写入，不再接受客户端自填
    assert content["nickname"] == registered_user["full_name"]
    assert content["user_id"] == registered_user["id"]

    listed = client.get(comments_url)
    assert listed.status_code == 200
    body = listed.json()
    assert body["count"] == 1
    assert body["data"][0]["id"] == content["id"]


def test_create_comment_nickname_falls_back_to_email_prefix(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    event = create_random_event(client, normal_user_token_headers)
    response = client.post(
        f"{settings.API_V1_STR}/events/{event['id']}/comments/",
        json={"content": "没有昵称的用户，昵称快照退回邮箱前缀。"},
        headers=normal_user_token_headers,
    )
    assert response.status_code == 201
    assert response.json()["nickname"] == settings.EMAIL_TEST_USER.split("@")[0]
