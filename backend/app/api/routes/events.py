import uuid
from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Response, status

from app import crud
from app.api.deps import RequiredUser, SessionDep
from app.models import (
    AudienceScope,
    Comment,
    CommentCreate,
    CommentPublic,
    CommentsPublic,
    Event,
    EventCreate,
    EventPublic,
    EventsPublic,
    EventType,
    EventUpdate,
    PublisherType,
    User,
)

router = APIRouter(prefix="/events", tags=["events"])

# 这些字段在库里 NOT NULL：PATCH 显式传 null 时要在路由层拦下，别让数据库约束报 500
_EVENT_REQUIRED_FIELDS = {
    "title",
    "description",
    "event_type",
    "publisher_type",
    "publisher_name",
    "audience_scope",
    "starts_at",
    "ends_at",
    "registration_deadline",
}


def _get_event_or_404(*, session: SessionDep, event_id: uuid.UUID) -> Event:
    event = crud.get_event(session=session, event_id=event_id)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="活动不存在"
        )
    return event


def _ensure_event_writable(event: Event, current_user: User) -> None:
    if event.owner_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="只能修改自己发布的活动"
        )


def _comment_nickname(user: User) -> str:
    # 昵称是评论发布时的快照，之后用户改昵称不影响历史评论
    nickname = (user.full_name or "").strip() or user.email.split("@", 1)[0]
    return nickname[:30]


@router.get("/", response_model=EventsPublic)
def read_events(
    *,
    session: SessionDep,
    q: str | None = Query(default=None, max_length=80),
    event_type: EventType | None = None,
    publisher_type: PublisherType | None = None,
    audience_scope: AudienceScope | None = None,
    from_: datetime | None = Query(default=None, alias="from"),
    to: datetime | None = None,
    sort: Literal["start_asc", "deadline_asc"] = "start_asc",
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
) -> Any:
    events, count = crud.get_events(
        session=session,
        q=q,
        event_type=event_type,
        publisher_type=publisher_type,
        audience_scope=audience_scope,
        range_from=from_,
        range_to=to,
        sort=sort,
        skip=skip,
        limit=limit,
    )
    events_public = [EventPublic.model_validate(event) for event in events]
    return EventsPublic(data=events_public, count=count)


# 必须注册在 /{event_id} 之前，否则 "mine" 会被当成 UUID 路径参数解析
@router.get("/mine/", response_model=EventsPublic)
def read_my_events(
    *,
    session: SessionDep,
    current_user: RequiredUser,
    sort: Literal["start_asc", "deadline_asc"] = "start_asc",
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
) -> Any:
    events, count = crud.get_events(
        session=session,
        owner_id=current_user.id,
        sort=sort,
        skip=skip,
        limit=limit,
    )
    events_public = [EventPublic.model_validate(event) for event in events]
    return EventsPublic(data=events_public, count=count)


@router.get("/{event_id}", response_model=EventPublic)
def read_event(*, session: SessionDep, event_id: uuid.UUID) -> Any:
    return _get_event_or_404(session=session, event_id=event_id)


@router.post("/", response_model=EventPublic, status_code=status.HTTP_201_CREATED)
def create_event(
    *, session: SessionDep, event_in: EventCreate, current_user: RequiredUser
) -> Any:
    event_data = event_in.model_dump()
    # 数据库里链接按字符串存；入参的 http(s) 校验由 HttpUrl 完成
    event_data["link"] = str(event_in.link) if event_in.link else None
    event = Event(owner_id=current_user.id, **event_data)
    session.add(event)
    session.commit()
    session.refresh(event)
    return event


@router.patch("/{event_id}", response_model=EventPublic)
def update_event(
    *,
    session: SessionDep,
    event_id: uuid.UUID,
    event_in: EventUpdate,
    current_user: RequiredUser,
) -> Any:
    event = _get_event_or_404(session=session, event_id=event_id)
    _ensure_event_writable(event, current_user)

    update_data = event_in.model_dump(exclude_unset=True, exclude={"link"})
    for field in _EVENT_REQUIRED_FIELDS.intersection(update_data):
        if update_data[field] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="必填字段不能为空",
            )

    # 时间关系要拿合并后的值判断：只改一个时间字段时也能发现非法组合
    starts_at = update_data.get("starts_at", event.starts_at)
    ends_at = update_data.get("ends_at", event.ends_at)
    registration_deadline = update_data.get(
        "registration_deadline", event.registration_deadline
    )
    if ends_at <= starts_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="结束时间必须晚于开始时间",
        )
    if registration_deadline > ends_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="报名截止时间不能晚于活动结束时间",
        )

    event = crud.update_event(session=session, db_event=event, event_in=event_in)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    *, session: SessionDep, event_id: uuid.UUID, current_user: RequiredUser
) -> Response:
    event = _get_event_or_404(session=session, event_id=event_id)
    _ensure_event_writable(event, current_user)
    crud.delete_event(session=session, db_event=event)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{event_id}/comments/", response_model=CommentsPublic)
def read_event_comments(*, session: SessionDep, event_id: uuid.UUID) -> Any:
    _get_event_or_404(session=session, event_id=event_id)
    comments = crud.get_comments_by_event(session=session, event_id=event_id)
    comments_public = [CommentPublic.model_validate(item) for item in comments]
    return CommentsPublic(data=comments_public, count=len(comments_public))


@router.post(
    "/{event_id}/comments/",
    response_model=CommentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    *,
    session: SessionDep,
    event_id: uuid.UUID,
    comment_in: CommentCreate,
    current_user: RequiredUser,
) -> Any:
    _get_event_or_404(session=session, event_id=event_id)
    comment = Comment.model_validate(
        comment_in,
        update={
            "event_id": event_id,
            "user_id": current_user.id,
            "nickname": _comment_nickname(current_user),
        },
    )
    session.add(comment)
    session.commit()
    session.refresh(comment)
    return comment
