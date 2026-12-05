from fastapi.testclient import TestClient

from app.core.config import settings
from tests.utils.event import create_random_event


def test_create_comment_empty_content(client: TestClient) -> None:
    event = create_random_event(client)
    response = client.post(
        f"{settings.API_V1_STR}/events/{event['id']}/comments/",
        json={"nickname": "小明", "content": "   "},
    )
    assert response.status_code == 422


def test_create_comment_success(client: TestClient) -> None:
    event = create_random_event(client)
    comments_url = f"{settings.API_V1_STR}/events/{event['id']}/comments/"
    payload = {"nickname": "小明", "content": "材料要学院盖章，别忘带学生证。"}
    response = client.post(comments_url, json=payload)
    assert response.status_code == 201
    content = response.json()
    assert content["event_id"] == event["id"]
    assert content["content"] == payload["content"]
    assert content["nickname"] == payload["nickname"]

    listed = client.get(comments_url)
    assert listed.status_code == 200
    body = listed.json()
    assert body["count"] == 1
    assert body["data"][0]["id"] == content["id"]
