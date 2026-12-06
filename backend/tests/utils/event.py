from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.core.config import settings
from tests.utils.utils import random_lower_string


def random_event_payload(**overrides: Any) -> dict[str, Any]:
    """构造一组合法的创建活动请求体，可用关键字参数覆盖任意字段。"""
    now = datetime.now(UTC)
    token = random_lower_string()[:8]
    payload: dict[str, Any] = {
        "title": f"测试讲座{token}",
        "summary": "测试用的一句话简介",
        "description": "测试用活动介绍。\n第二段，保留换行。",
        "event_type": "lecture",
        "publisher_type": "college",
        "publisher_name": f"测试学院{token}",
        "audience_scope": "all",
        "starts_at": (now + timedelta(days=1)).isoformat(),
        "ends_at": (now + timedelta(days=2)).isoformat(),
        "registration_deadline": (now + timedelta(hours=12)).isoformat(),
        "location": "教三 201",
        "link": "https://example.com/signup",
    }
    payload.update(overrides)
    return payload


def create_random_event(
    client: TestClient, headers: dict[str, str], **overrides: Any
) -> dict[str, Any]:
    """以指定登录身份创建一条活动，返回创建结果。"""
    response = client.post(
        f"{settings.API_V1_STR}/events/",
        json=random_event_payload(**overrides),
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()
