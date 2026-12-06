import uuid
from datetime import UTC, datetime
from enum import StrEnum
from typing import Self

import sqlalchemy as sa
from pydantic import (
    ConfigDict,
    EmailStr,
    HttpUrl,
    field_validator,
    model_validator,
)
from sqlmodel import Field, Relationship, SQLModel


def get_datetime_utc() -> datetime:
    return datetime.now(UTC)


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    is_superuser: bool = False
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on creation
class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on update, all are optional
class UserUpdate(SQLModel):
    email: EmailStr | None = Field(default=None, max_length=255)
    is_active: bool | None = None
    is_superuser: bool | None = None
    full_name: str | None = Field(default=None, max_length=255)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class UserUpdateMe(SQLModel):
    full_name: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=255)


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# Database model, database table inferred from class name
class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str
    created_at: datetime | None = Field(default_factory=get_datetime_utc)
    items: list[Item] = Relationship(back_populates="owner", cascade_delete=True)


# Properties to return via API, id is always required
class UserPublic(UserBase):
    id: uuid.UUID
    created_at: datetime | None = None


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


# Shared properties
class ItemBase(SQLModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=255)


# Properties to receive on item creation
class ItemCreate(ItemBase):
    pass


# Properties to receive on item update
class ItemUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=255)


# Database model, database table inferred from class name
class Item(ItemBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime | None = Field(default_factory=get_datetime_utc)
    owner_id: uuid.UUID = Field(
        foreign_key="user.id", nullable=False, ondelete="CASCADE"
    )
    owner: User | None = Relationship(back_populates="items")


# Properties to return via API, id is always required
class ItemPublic(ItemBase):
    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime | None = None


class ItemsPublic(SQLModel):
    data: list[ItemPublic]
    count: int


# ---------------------------------------------------------------------------
# 活动与评论
# ---------------------------------------------------------------------------


class EventType(StrEnum):
    """活动类型；存 VARCHAR，避免 PostgreSQL 原生 enum 的迁移坑（D7）。"""

    lecture = "lecture"
    contest = "contest"
    club = "club"
    volunteer = "volunteer"
    sports = "sports"
    other = "other"


class PublisherType(StrEnum):
    """发布者类型。"""

    college = "college"
    organization = "organization"
    individual = "individual"


class AudienceScope(StrEnum):
    """活动面向对象。"""

    all = "all"
    college = "college"
    grade = "grade"


def _enum_column(enum_type: type[StrEnum]) -> sa.Enum:
    """枚举映射为带长度限制的 VARCHAR；用原生 enum 后续加值还要改迁移（D7）。"""
    return sa.Enum(
        enum_type,
        native_enum=False,
        length=20,
        values_callable=lambda cls: [member.value for member in cls],
    )


class EventBase(SQLModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=120)
    summary: str | None = Field(default=None, max_length=200)
    description: str = Field(min_length=1, max_length=5000, sa_type=sa.Text())
    event_type: EventType = Field(sa_type=_enum_column(EventType), index=True)
    publisher_type: PublisherType = Field(
        sa_type=_enum_column(PublisherType), index=True
    )
    publisher_name: str = Field(min_length=1, max_length=60)
    audience_scope: AudienceScope = Field(
        default=AudienceScope.all, sa_type=_enum_column(AudienceScope)
    )
    audience_text: str | None = Field(default=None, max_length=60)
    starts_at: datetime = Field(sa_type=sa.DateTime(timezone=True), index=True)
    ends_at: datetime = Field(sa_type=sa.DateTime(timezone=True), index=True)
    registration_deadline: datetime = Field(
        sa_type=sa.DateTime(timezone=True), index=True
    )
    location: str | None = Field(default=None, max_length=120)
    link: HttpUrl | None = Field(default=None, max_length=500, sa_type=sa.String(500))

    @field_validator("starts_at", "ends_at", "registration_deadline", mode="after")
    @classmethod
    def _assume_utc(cls, value: datetime) -> datetime:
        # 不带时区的输入按 UTC 处理，避免与 timestamptz 比较时报 TypeError
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value

    @model_validator(mode="after")
    def _validate_time_window(self) -> Self:
        if self.ends_at <= self.starts_at:
            raise ValueError("结束时间必须晚于开始时间")
        if self.registration_deadline > self.ends_at:
            raise ValueError("报名截止时间不能晚于活动结束时间")
        return self


class EventCreate(EventBase):
    pass


class EventUpdate(SQLModel):
    """部分更新：字段全部可选；时间关系要等合并进原记录后才校验。"""

    model_config = ConfigDict(str_strip_whitespace=True)

    title: str | None = Field(default=None, min_length=1, max_length=120)
    summary: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    event_type: EventType | None = None
    publisher_type: PublisherType | None = None
    publisher_name: str | None = Field(default=None, min_length=1, max_length=60)
    audience_scope: AudienceScope | None = None
    audience_text: str | None = Field(default=None, max_length=60)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    registration_deadline: datetime | None = None
    location: str | None = Field(default=None, max_length=120)
    link: HttpUrl | None = Field(default=None, max_length=500)

    @field_validator("starts_at", "ends_at", "registration_deadline", mode="after")
    @classmethod
    def _assume_utc(cls, value: datetime | None) -> datetime | None:
        # 与创建校验保持一致：不带时区的输入按 UTC 处理
        if value is None:
            return None
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value


class Event(EventBase, table=True):
    __table_args__ = (
        sa.CheckConstraint(
            "ends_at > starts_at", name="ck_event_ends_at_after_starts_at"
        ),
        sa.CheckConstraint(
            "registration_deadline <= ends_at",
            name="ck_event_deadline_not_after_ends_at",
        ),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    owner_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL", index=True
    )
    is_sample: bool = Field(default=False)
    created_at: datetime = Field(
        default_factory=get_datetime_utc, sa_type=sa.DateTime(timezone=True)
    )
    comments: list[Comment] = Relationship(back_populates="event", cascade_delete=True)


class EventPublic(EventBase):
    id: uuid.UUID
    owner_id: uuid.UUID | None = None
    is_sample: bool = False
    created_at: datetime


class EventsPublic(SQLModel):
    data: list[EventPublic]
    count: int


class CommentBase(SQLModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    nickname: str = Field(min_length=1, max_length=30)
    content: str = Field(min_length=1, max_length=500)


class CommentCreate(SQLModel):
    # 昵称由服务端按登录身份写入，客户端只提交内容
    model_config = ConfigDict(str_strip_whitespace=True)

    content: str = Field(min_length=1, max_length=500)


class Comment(CommentBase, table=True):
    __table_args__ = (
        sa.Index("ix_comment_event_id_created_at", "event_id", "created_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_id: uuid.UUID = Field(foreign_key="event.id", nullable=False, ondelete="CASCADE")
    user_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="SET NULL", index=True
    )
    created_at: datetime = Field(
        default_factory=get_datetime_utc, sa_type=sa.DateTime(timezone=True)
    )
    event: Event | None = Relationship(back_populates="comments")


class CommentPublic(CommentBase):
    id: uuid.UUID
    event_id: uuid.UUID
    user_id: uuid.UUID | None = None
    created_at: datetime


class CommentsPublic(SQLModel):
    data: list[CommentPublic]
    count: int



# Generic message
class Message(SQLModel):
    message: str


# JSON payload containing access token
class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"


# Contents of JWT token
class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)
