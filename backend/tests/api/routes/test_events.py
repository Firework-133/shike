import uuid
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.core.config import settings
from tests.utils.event import create_random_event, random_event_payload

EVENTS_URL = f"{settings.API_V1_STR}/events/"


def test_create_event(client: TestClient, user_token_headers: dict[str, str]) -> None:
    data = random_event_payload()
    response = client.post(EVENTS_URL, json=data, headers=user_token_headers)
    assert response.status_code == 201
    content = response.json()
    assert content["title"] == data["title"]
    assert content["event_type"] == "lecture"
    assert content["publisher_type"] == "college"
    assert content["audience_scope"] == "all"
    assert content["is_sample"] is False
    assert uuid.UUID(content["id"])
    assert content["created_at"] is not None
    # 创建者的账号 id 要落到 owner_id，权限判断与「我的发布」都依赖它
    current_user = client.get(
        f"{settings.API_V1_STR}/users/me", headers=user_token_headers
    ).json()
    assert content["owner_id"] == current_user["id"]


def test_create_event_end_before_start(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    data = random_event_payload()
    starts_at = datetime.fromisoformat(data["starts_at"])
    data["ends_at"] = (starts_at - timedelta(hours=1)).isoformat()
    response = client.post(EVENTS_URL, json=data, headers=user_token_headers)
    assert response.status_code == 422
    assert "结束时间必须晚于开始时间" in str(response.json()["detail"])


def test_create_event_deadline_after_end(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    data = random_event_payload()
    ends_at = datetime.fromisoformat(data["ends_at"])
    data["registration_deadline"] = (ends_at + timedelta(hours=1)).isoformat()
    response = client.post(EVENTS_URL, json=data, headers=user_token_headers)
    assert response.status_code == 422
    assert "报名截止时间不能晚于活动结束时间" in str(response.json()["detail"])


def test_create_event_empty_title(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    data = random_event_payload(title="   ")
    response = client.post(EVENTS_URL, json=data, headers=user_token_headers)
    assert response.status_code == 422


def test_search_events_by_keyword(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    created = create_random_event(client, user_token_headers)
    response = client.get(EVENTS_URL, params={"q": created["title"]})
    assert response.status_code == 200
    content = response.json()
    assert any(item["id"] == created["id"] for item in content["data"])

    response = client.get(EVENTS_URL, params={"q": "讲座"})
    assert response.status_code == 200
    items = response.json()["data"]
    assert items
    for item in items:
        haystack = f"{item['title']}{item['description']}{item['publisher_name']}"
        assert "讲座" in haystack


def test_filter_events_by_event_type(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    contest = create_random_event(client, user_token_headers, event_type="contest")
    lecture = create_random_event(client, user_token_headers, event_type="lecture")
    response = client.get(EVENTS_URL, params={"event_type": "contest", "limit": 100})
    assert response.status_code == 200
    content = response.json()
    ids = {item["id"] for item in content["data"]}
    assert contest["id"] in ids
    assert lecture["id"] not in ids
    for item in content["data"]:
        assert item["event_type"] == "contest"


def test_filter_events_by_time_range_overlap(
    client: TestClient, user_token_headers: dict[str, str]
) -> None:
    now = datetime.now(UTC)
    spanning = create_random_event(
        client,
        user_token_headers,
        starts_at=(now - timedelta(days=2)).isoformat(),
        ends_at=(now + timedelta(days=10)).isoformat(),
        registration_deadline=(now - timedelta(hours=1)).isoformat(),
    )
    outside = create_random_event(
        client,
        user_token_headers,
        starts_at=(now + timedelta(days=20)).isoformat(),
        ends_at=(now + timedelta(days=21)).isoformat(),
        registration_deadline=(now + timedelta(days=19)).isoformat(),
    )
    response = client.get(
        EVENTS_URL,
        params={
            "from": (now + timedelta(days=5)).isoformat(),
            "to": (now + timedelta(days=7)).isoformat(),
            "limit": 100,
        },
    )
    assert response.status_code == 200
    ids = {item["id"] for item in response.json()["data"]}
    assert spanning["id"] in ids
    assert outside["id"] not in ids


def test_read_event_not_found(client: TestClient) -> None:
    response = client.get(f"{EVENTS_URL}{uuid.uuid4()}")
    assert response.status_code == 404
    assert response.json()["detail"] == "活动不存在"
