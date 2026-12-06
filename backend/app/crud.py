import uuid
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import or_
from sqlmodel import Session, col, func, select

from app.core.security import get_password_hash, verify_password
from app.models import (
    AudienceScope,
    Comment,
    Event,
    EventType,
    EventUpdate,
    Item,
    ItemCreate,
    PublisherType,
    User,
    UserCreate,
    UserUpdate,
)


def create_user(*, session: Session, user_create: UserCreate) -> User:
    db_obj = User.model_validate(
        user_create, update={"hashed_password": get_password_hash(user_create.password)}
    )
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj


def update_user(*, session: Session, db_user: User, user_in: UserUpdate) -> Any:
    user_data = user_in.model_dump(exclude_unset=True)
    extra_data = {}
    if "password" in user_data:
        password = user_data["password"]
        hashed_password = get_password_hash(password)
        extra_data["hashed_password"] = hashed_password
    db_user.sqlmodel_update(user_data, update=extra_data)
    session.add(db_user)
    session.commit()
    session.refresh(db_user)
    return db_user


def get_user_by_email(*, session: Session, email: str) -> User | None:
    statement = select(User).where(User.email == email)
    session_user = session.exec(statement).first()
    return session_user


# Dummy hash to use for timing attack prevention when user is not found
# This is an Argon2 hash of a random password, used to ensure constant-time comparison
DUMMY_HASH = "$argon2id$v=19$m=65536,t=3,p=4$MjQyZWE1MzBjYjJlZTI0Yw$YTU4NGM5ZTZmYjE2NzZlZjY0ZWY3ZGRkY2U2OWFjNjk"


def authenticate(*, session: Session, email: str, password: str) -> User | None:
    db_user = get_user_by_email(session=session, email=email)
    if not db_user:
        # Prevent timing attacks by running password verification even when user doesn't exist
        # This ensures the response time is similar whether or not the email exists
        verify_password(password, DUMMY_HASH)
        return None
    verified, updated_password_hash = verify_password(password, db_user.hashed_password)
    if not verified:
        return None
    if updated_password_hash:
        db_user.hashed_password = updated_password_hash
        session.add(db_user)
        session.commit()
        session.refresh(db_user)
    return db_user


def create_item(*, session: Session, item_in: ItemCreate, owner_id: uuid.UUID) -> Item:
    db_item = Item.model_validate(item_in, update={"owner_id": owner_id})
    session.add(db_item)
    session.commit()
    session.refresh(db_item)
    return db_item


def _event_conditions(
    *,
    owner_id: uuid.UUID | None,
    q: str | None,
    event_type: EventType | None,
    publisher_type: PublisherType | None,
    audience_scope: AudienceScope | None,
    range_from: datetime | None,
    range_to: datetime | None,
) -> list[Any]:
    conditions: list[Any] = []
    if owner_id is not None:
        conditions.append(col(Event.owner_id) == owner_id)
    if q:
        pattern = f"%{q}%"
        conditions.append(
            or_(
                col(Event.title).ilike(pattern),
                col(Event.description).ilike(pattern),
                col(Event.publisher_name).ilike(pattern),
            )
        )
    if event_type is not None:
        conditions.append(col(Event.event_type) == event_type)
    if publisher_type is not None:
        conditions.append(col(Event.publisher_type) == publisher_type)
    if audience_scope is not None:
        conditions.append(col(Event.audience_scope) == audience_scope)
    # 与查询区间有交集：开始早于区间终点且结束不早于区间起点
    if range_to is not None:
        conditions.append(col(Event.starts_at) < range_to)
    if range_from is not None:
        conditions.append(col(Event.ends_at) >= range_from)
    return conditions


def get_events(
    *,
    session: Session,
    owner_id: uuid.UUID | None = None,
    q: str | None = None,
    event_type: EventType | None = None,
    publisher_type: PublisherType | None = None,
    audience_scope: AudienceScope | None = None,
    range_from: datetime | None = None,
    range_to: datetime | None = None,
    sort: Literal["start_asc", "deadline_asc"] = "start_asc",
    skip: int = 0,
    limit: int = 100,
) -> tuple[list[Event], int]:
    """按筛选条件分页查询活动，同时返回符合条件的总条数。"""
    conditions = _event_conditions(
        owner_id=owner_id,
        q=q,
        event_type=event_type,
        publisher_type=publisher_type,
        audience_scope=audience_scope,
        range_from=range_from,
        range_to=range_to,
    )
    count = session.exec(select(func.count()).select_from(Event).where(*conditions)).one()
    statement = select(Event).where(*conditions)
    if sort == "deadline_asc":
        statement = statement.order_by(
            col(Event.registration_deadline).asc(), col(Event.starts_at).asc()
        )
    else:
        statement = statement.order_by(
            col(Event.starts_at).asc(), col(Event.registration_deadline).asc()
        )
    events = list(session.exec(statement.offset(skip).limit(limit)).all())
    return events, count


def get_comments_by_event(*, session: Session, event_id: uuid.UUID) -> list[Comment]:
    statement = (
        select(Comment)
        .where(Comment.event_id == event_id)
        .order_by(col(Comment.created_at).desc())
    )
    return list(session.exec(statement).all())


def get_event(*, session: Session, event_id: uuid.UUID) -> Event | None:
    return session.get(Event, event_id)


def update_event(*, session: Session, db_event: Event, event_in: EventUpdate) -> Event:
    event_data = event_in.model_dump(exclude_unset=True)
    # 链接列按字符串存，与创建接口一致
    if event_data.get("link") is not None:
        event_data["link"] = str(event_data["link"])
    db_event.sqlmodel_update(event_data)
    session.add(db_event)
    session.commit()
    session.refresh(db_event)
    return db_event


def delete_event(*, session: Session, db_event: Event) -> None:
    session.delete(db_event)
    session.commit()
