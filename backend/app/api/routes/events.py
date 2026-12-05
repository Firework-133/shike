import uuid
from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, status

from app import crud
from app.api.deps import SessionDep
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
    PublisherType,
)

router = APIRouter(prefix="/events", tags=["events"])


def _get_event_or_404(*, session: SessionDep, event_id: uuid.UUID) -> Event:
    event = session.get(Event, event_id)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="活动不存在"
        )
    return event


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


@router.get("/{event_id}", response_model=EventPublic)
def read_event(*, session: SessionDep, event_id: uuid.UUID) -> Any:
    return _get_event_or_404(session=session, event_id=event_id)


@router.post("/", response_model=EventPublic, status_code=status.HTTP_201_CREATED)
def create_event(*, session: SessionDep, event_in: EventCreate) -> Any:
    event_data = event_in.model_dump()
    # 数据库里链接按字符串存；入参的 http(s) 校验由 HttpUrl 完成
    event_data["link"] = str(event_in.link) if event_in.link else None
    event = Event(**event_data)
    session.add(event)
    session.commit()
    session.refresh(event)
    return event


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
    *, session: SessionDep, event_id: uuid.UUID, comment_in: CommentCreate
) -> Any:
    _get_event_or_404(session=session, event_id=event_id)
    comment = Comment.model_validate(comment_in, update={"event_id": event_id})
    session.add(comment)
    session.commit()
    session.refresh(comment)
    return comment
