"""账号归属与活动权限的接口用例（task-6）。

覆盖注册/登录、写接口必须登录、owner 归属、mine 列表、PATCH/DELETE 权限、
时间关系校验与评论昵称快照。文件内用例按顺序执行，快照用例放在最后，
因为它会改写 registered_user 的昵称。
"""

import uuid
from datetime import datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.core.config import settings
from tests.utils.event import create_random_event, random_event_payload
from tests.utils.utils import random_email, random_lower_string

EVENTS_URL = f"{settings.API_V1_STR}/events/"
SIGNUP_URL = f"{settings.API_V1_STR}/users/signup"
LOGIN_URL = f"{settings.API_V1_STR}/login/access-token"
ME_URL = f"{settings.API_V1_STR}/users/me"


def _signup(client: TestClient, **overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "email": random_email(),
        "password": random_lower_string(),
        "full_name": "新同学",
    }
    payload.update(overrides)
    response = client.post(SIGNUP_URL, json=payload)
    assert response.status_code == 200, response.text
    return response.json()


def test_signup_returns_public_user(client: TestClient) -> None:
    email = random_email()
    user = _signup(client, email=email)
    assert user["email"] == email
    assert user["full_name"] == "新同学"
    assert user["is_superuser"] is False
    # 哈希密码不能出现在任何响应里
    assert "hashed_password" not in user


def test_signup_duplicate_email_returns_400(client: TestClient) -> None:
    payload = {
        "email": random_email(),
        "password": random_lower_string(),
        "full_name": "重复邮箱",
    }
    assert client.post(SIGNUP_URL, json=payload).status_code == 200
    response = client.post(SIGNUP_URL, json=payload)
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


def test_login_returns_access_token(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    response = client.post(
        LOGIN_URL,
        data={
            "username": registered_user["email"],
            "password": registered_user["password"],
        },
    )
    assert response.status_code == 200
    assert response.json()["access_token"]


def test_login_wrong_password_returns_400(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    response = client.post(
        LOGIN_URL,
        data={
            "username": registered_user["email"],
            "password": f"{registered_user['password']}-wrong",
        },
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Incorrect email or password"


def test_create_event_requires_login(client: TestClient) -> None:
    response = client.post(EVENTS_URL, json=random_event_payload())
    assert response.status_code == 401
    assert response.json()["detail"] == "请先登录"


def test_create_event_with_invalid_token_returns_401(client: TestClient) -> None:
    response = client.post(
        EVENTS_URL,
        json=random_event_payload(),
        headers={"Authorization": "Bearer not-a-valid-token"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "请先登录"


def test_create_event_sets_owner(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    event = create_random_event(client, registered_user["headers"])
    assert event["owner_id"] == registered_user["id"]


def test_my_events_only_returns_own(
    client: TestClient,
    registered_user: dict[str, Any],
    other_user_token_headers: dict[str, str],
) -> None:
    own = create_random_event(client, registered_user["headers"])
    others = create_random_event(client, other_user_token_headers)
    response = client.get(f"{EVENTS_URL}mine/", headers=registered_user["headers"])
    assert response.status_code == 200
    body = response.json()
    ids = {item["id"] for item in body["data"]}
    assert own["id"] in ids
    assert others["id"] not in ids
    for item in body["data"]:
        assert item["owner_id"] == registered_user["id"]


def test_patch_other_users_event_returns_403(
    client: TestClient,
    registered_user: dict[str, Any],
    other_user_token_headers: dict[str, str],
) -> None:
    event = create_random_event(client, other_user_token_headers)
    response = client.patch(
        f"{EVENTS_URL}{event['id']}",
        json={"title": "被别人改掉的标题"},
        headers=registered_user["headers"],
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "只能修改自己发布的活动"
    # 被拒绝的请求不能留下写库痕迹
    assert client.get(f"{EVENTS_URL}{event['id']}").json()["title"] == event["title"]


def test_delete_other_users_event_returns_403(
    client: TestClient,
    registered_user: dict[str, Any],
    other_user_token_headers: dict[str, str],
) -> None:
    event = create_random_event(client, other_user_token_headers)
    response = client.delete(
        f"{EVENTS_URL}{event['id']}", headers=registered_user["headers"]
    )
    assert response.status_code == 403
    assert client.get(f"{EVENTS_URL}{event['id']}").status_code == 200


def test_delete_event_requires_login(client: TestClient) -> None:
    response = client.delete(f"{EVENTS_URL}{uuid.uuid4()}")
    assert response.status_code == 401
    assert response.json()["detail"] == "请先登录"


def test_owner_can_patch_event(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    event = create_random_event(client, registered_user["headers"])
    response = client.patch(
        f"{EVENTS_URL}{event['id']}",
        json={"title": "更新后的标题", "location": "教五 101"},
        headers=registered_user["headers"],
    )
    assert response.status_code == 200
    content = response.json()
    assert content["title"] == "更新后的标题"
    assert content["location"] == "教五 101"
    # 未提交的字段保持原值，PATCH 是局部更新
    assert content["starts_at"] == event["starts_at"]
    assert content["owner_id"] == event["owner_id"]


def test_patch_event_validates_merged_time_window(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    event = create_random_event(client, registered_user["headers"])
    starts_at = datetime.fromisoformat(event["starts_at"])
    ends_at = datetime.fromisoformat(event["ends_at"])

    # 只改 ends_at，也要拿合并后的值发现「结束早于开始」
    response = client.patch(
        f"{EVENTS_URL}{event['id']}",
        json={"ends_at": (starts_at - timedelta(hours=1)).isoformat()},
        headers=registered_user["headers"],
    )
    assert response.status_code == 422
    assert "结束时间必须晚于开始时间" in str(response.json()["detail"])

    response = client.patch(
        f"{EVENTS_URL}{event['id']}",
        json={"registration_deadline": (ends_at + timedelta(hours=1)).isoformat()},
        headers=registered_user["headers"],
    )
    assert response.status_code == 422
    assert "报名截止时间不能晚于活动结束时间" in str(response.json()["detail"])


def test_patch_and_delete_missing_event_returns_404(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    event_id = uuid.uuid4()
    response = client.patch(
        f"{EVENTS_URL}{event_id}",
        json={"title": "不存在的活动"},
        headers=registered_user["headers"],
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "活动不存在"

    response = client.delete(
        f"{EVENTS_URL}{event_id}", headers=registered_user["headers"]
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "活动不存在"


def test_owner_can_delete_event(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    event = create_random_event(client, registered_user["headers"])
    response = client.delete(
        f"{EVENTS_URL}{event['id']}", headers=registered_user["headers"]
    )
    assert response.status_code == 204
    assert client.get(f"{EVENTS_URL}{event['id']}").status_code == 404


def test_superuser_can_patch_others_event(
    client: TestClient,
    other_user_token_headers: dict[str, str],
    superuser_token_headers: dict[str, str],
) -> None:
    event = create_random_event(client, other_user_token_headers)
    response = client.patch(
        f"{EVENTS_URL}{event['id']}",
        json={"location": "超级用户代改的场地"},
        headers=superuser_token_headers,
    )
    assert response.status_code == 200
    assert response.json()["location"] == "超级用户代改的场地"


def test_create_comment_requires_login(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    event = create_random_event(client, registered_user["headers"])
    response = client.post(
        f"{EVENTS_URL}{event['id']}/comments/", json={"content": "匿名评论"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "请先登录"


def test_comment_nickname_is_snapshot(
    client: TestClient, registered_user: dict[str, Any]
) -> None:
    # 这条是其余用例的「最后一条」，它会改昵称，所以之后不要再断言旧昵称
    headers = registered_user["headers"]
    event = create_random_event(client, headers)
    comments_url = f"{EVENTS_URL}{event['id']}/comments/"
    response = client.post(
        comments_url,
        json={"content": "昵称应该在发布评论时固化。"},
        headers=headers,
    )
    assert response.status_code == 201
    comment = response.json()
    assert comment["nickname"] == registered_user["full_name"]
    assert comment["user_id"] == registered_user["id"]

    renamed = client.patch(
        ME_URL, json={"full_name": "改名之后的昵称"}, headers=headers
    )
    assert renamed.status_code == 200
    listed = client.get(comments_url)
    assert listed.status_code == 200
    assert listed.json()["data"][0]["nickname"] == registered_user["full_name"]
