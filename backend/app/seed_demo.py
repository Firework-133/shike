"""写入 PLAN §4.10 的示例活动、示例评论与示例账号（评论者与活动发布者）。

用法：
    uv run python -m app.seed_demo          # 已有示例数据时跳过，但会补齐示例账号与活动归属
    uv run python -m app.seed_demo --reset  # 清空示例活动后重建，并把评论关联到示例账号
"""

import argparse
import logging
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlmodel import Session, col, select

from app.core.db import engine
from app.core.security import get_password_hash
from app.models import (
    AudienceScope,
    Comment,
    Event,
    EventType,
    PublisherType,
    User,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

SHANGHAI = ZoneInfo("Asia/Shanghai")

# 演示账号：密码仅用于本地演示，README「示例数据」一节有说明
DEMO_USER_PASSWORD = "shike-demo-2026"
_DEMO_USERS: tuple[tuple[str, str], ...] = (
    ("王同学", "wang@example.com"),
    ("李同学", "li@example.com"),
    ("赵同学", "zhao@example.com"),
    ("桑梓学长", "sangzi@example.com"),
    ("摄影社", "photography@example.com"),
    ("陈同学", "chen@example.com"),
    # 示例活动发布者账号：让示例活动也有真实归属，登录后可在「我的发布」里编辑
    ("计算机学院", "cs@example.com"),
    ("人工智能学院", "ai@example.com"),
    ("桑梓实验室", "sangzi.lab@example.com"),
    ("校青年志愿者协会", "volunteer@example.com"),
    ("教务处", "jwc@example.com"),
    ("周同学", "zhou@example.com"),
    ("校红十字会", "redcross@example.com"),
    ("校学生会", "union@example.com"),
)
DEMO_USER_EMAILS = tuple(email for _, email in _DEMO_USERS)


def _ensure_demo_users(session: Session) -> dict[str, User]:
    """按邮箱创建或复用示例账号，返回「账号名 → 账号」映射，供评论与活动绑定。"""
    users: dict[str, User] = {}
    for full_name, email in _DEMO_USERS:
        user = session.exec(select(User).where(User.email == email)).first()
        if user is None:
            user = User(
                email=email,
                full_name=full_name,
                hashed_password=get_password_hash(DEMO_USER_PASSWORD),
                is_active=True,
            )
            session.add(user)
            session.flush()
        users[full_name] = user
    return users


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    """按上海本地时间构造时间点，再转成 UTC 入库（D5）。"""
    return datetime.combine(day, time(hour, minute), tzinfo=SHANGHAI).astimezone(UTC)


def _sample_event(
    *,
    title: str,
    summary: str,
    description: str,
    event_type: EventType,
    publisher_type: PublisherType,
    owner: User,
    starts_at: datetime,
    ends_at: datetime,
    registration_deadline: datetime,
    audience_scope: AudienceScope = AudienceScope.all,
    audience_text: str | None = None,
    location: str | None = None,
    link: str | None = None,
) -> Event:
    return Event(
        title=f"示例｜{title}",
        summary=summary,
        description=description,
        event_type=event_type,
        publisher_type=publisher_type,
        publisher_name=owner.full_name,
        owner_id=owner.id,
        audience_scope=audience_scope,
        audience_text=audience_text,
        starts_at=starts_at,
        ends_at=ends_at,
        registration_deadline=registration_deadline,
        location=location,
        link=link,
        is_sample=True,
    )


def _build_events(today: date, accounts: dict[str, User]) -> list[Event]:
    tomorrow = today + timedelta(days=1)
    month_end = (today.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(
        days=1
    )
    return [
        _sample_event(
            title="挑战杯校内选拔赛",
            summary="面向全校的创新创业竞赛校内选拔，优秀项目推荐参加省赛。",
            description=(
                "第十八届「挑战杯」校内选拔赛开始报名。\n"
                "参赛团队需提交项目书并准备 5 分钟路演，评审重点为创新性与落地可行性。\n"
                "材料需学院盖章后提交至校团委办公室。"
            ),
            event_type=EventType.contest,
            publisher_type=PublisherType.college,
            owner=accounts["计算机学院"],
            audience_scope=AudienceScope.college,
            audience_text="计算机学院 2024 级",
            starts_at=_at(today + timedelta(days=4), 9),
            ends_at=_at(today + timedelta(days=5), 17),
            registration_deadline=_at(today - timedelta(days=6), 18),
            location="大学生活动中心 301",
            link="https://example.com/challenge-cup",
        ),
        _sample_event(
            title="人工智能前沿讲座",
            summary="从大模型到智能体，聊聊 AI 在校园与产业里的真实落地。",
            description=(
                "本次讲座邀请到人工智能学院老师与两位企业工程师，\n"
                "分享大模型应用开发、智能体工作流与就业准备。\n"
                "现场设提问环节，建议提前准备问题。"
            ),
            event_type=EventType.lecture,
            publisher_type=PublisherType.college,
            owner=accounts["人工智能学院"],
            starts_at=_at(tomorrow, 19),
            ends_at=_at(tomorrow, 20, 30),
            registration_deadline=_at(tomorrow, 12),
            location="图书馆报告厅",
            link="https://example.com/ai-lecture",
        ),
        _sample_event(
            title="桑梓实验室 2026 纳新",
            summary="实验室开放日 + 现场面试，欢迎对后端、前端、算法感兴趣的同学。",
            description=(
                "桑梓实验室 2026 年纳新开始。\n"
                "方向包括后端开发、前端开发、算法与产品，零基础也欢迎，现场会有学长学姐答疑。\n"
                "报名后请留意站内通知，面试安排会提前一天发送。"
            ),
            event_type=EventType.club,
            publisher_type=PublisherType.organization,
            owner=accounts["桑梓实验室"],
            starts_at=_at(today - timedelta(days=2), 10),
            ends_at=_at(today + timedelta(days=12), 22),
            registration_deadline=_at(today + timedelta(days=9), 23, 59),
            location="信息楼 A204",
            link="https://example.com/sangzi-recruit",
        ),
        _sample_event(
            title="校园马拉松志愿者招募",
            summary="补给、引导、存包岗位任选，服务时长计入志愿时长。",
            description=(
                "校园马拉松需要 60 名志愿者，岗位包括补给站、赛道引导与存包处。\n"
                "活动当天 6:30 集合，提供早餐与志愿者证书。"
            ),
            event_type=EventType.volunteer,
            publisher_type=PublisherType.organization,
            owner=accounts["校青年志愿者协会"],
            starts_at=_at(today + timedelta(days=5), 7),
            ends_at=_at(today + timedelta(days=5), 12),
            registration_deadline=_at(today + timedelta(days=2), 20),
            location="田径场",
            link="https://example.com/volunteer-marathon",
        ),
        _sample_event(
            title="期末自习室延长开放",
            summary="期末周自习室延长开放至 22:30，部分教室通宵开放。",
            description=(
                "为方便期末复习，教学三号楼 101—305 教室延长开放时间。\n"
                "请注意保持安静，离开时带走个人物品并关灯。"
            ),
            event_type=EventType.other,
            publisher_type=PublisherType.college,
            owner=accounts["教务处"],
            audience_scope=AudienceScope.college,
            audience_text="全校本科生",
            starts_at=_at(today + timedelta(days=10), 8),
            ends_at=_at(today + timedelta(days=40), 22, 30),
            registration_deadline=_at(today + timedelta(days=8), 18),
            location="教学三号楼",
        ),
        _sample_event(
            title="摄影社周三外拍",
            summary="扫街拍摄练习，器材可借用，欢迎新同学围观。",
            description=(
                "本次外拍路线为北门—老街—江边，全程约两小时。\n"
                "社团可借用两台相机，需要借用的同学提前在群里说一声。"
            ),
            event_type=EventType.club,
            publisher_type=PublisherType.organization,
            owner=accounts["摄影社"],
            starts_at=_at(today, 15),
            ends_at=_at(today, 17),
            registration_deadline=_at(today, 12),
            location="北门集合",
            link="https://example.com/photo-walk",
        ),
        _sample_event(
            title="数学建模校赛",
            summary="三人一队，72 小时完成一篇建模论文，优秀队伍推荐参加国赛。",
            description=(
                "数学建模校赛报名开始，允许跨学院组队，每队 1—3 人。\n"
                "赛题在开赛当天 8:00 公布，提交截止到第三天 20:00。"
            ),
            event_type=EventType.contest,
            publisher_type=PublisherType.individual,
            owner=accounts["陈同学"],
            starts_at=_at(today + timedelta(days=6), 8),
            ends_at=_at(today + timedelta(days=8), 20),
            registration_deadline=_at(today + timedelta(days=1), 23, 59),
            location="理科楼机房",
            link="https://example.com/math-modeling",
        ),
        _sample_event(
            title="迎新晚会",
            summary="迎新晚会已经结束，精彩回顾见学生会公众号。",
            description=(
                "2026 级迎新晚会已于上月举办，感谢所有演出人员与志愿者。\n"
                "晚会照片与节目视频已上传至学生会公众号。"
            ),
            event_type=EventType.sports,
            publisher_type=PublisherType.college,
            owner=accounts["校学生会"],
            starts_at=_at(today - timedelta(days=45), 19),
            ends_at=_at(today - timedelta(days=45), 21, 30),
            registration_deadline=_at(today - timedelta(days=50), 23, 59),
            location="体育馆",
            link="https://example.com/welcome-party",
        ),
        _sample_event(
            title="四六级模考",
            summary="考前全真模拟，含听力与作文批改，名额有限。",
            description=(
                "本次模考使用近三年真题，听力播放两遍，考后提供分数与讲评。\n"
                "请自备 2B 铅笔与耳机。"
            ),
            event_type=EventType.other,
            publisher_type=PublisherType.individual,
            owner=accounts["王同学"],
            starts_at=_at(today + timedelta(days=9), 9),
            ends_at=_at(today + timedelta(days=9), 11, 30),
            registration_deadline=_at(today + timedelta(days=7), 22),
            location="外语楼 502",
        ),
        _sample_event(
            title="开源软件交流会",
            summary="聊聊开源项目如何入门、如何参与社区贡献。",
            description=(
                "本次交流会邀请到几位活跃在开源社区的同学，\n"
                "分享从第一个 Pull Request 到成为维护者的经历。\n"
                "欢迎带着自己的项目来交流。"
            ),
            event_type=EventType.lecture,
            publisher_type=PublisherType.individual,
            owner=accounts["周同学"],
            starts_at=_at(today + timedelta(days=13), 19),
            ends_at=_at(today + timedelta(days=13), 21),
            registration_deadline=_at(today + timedelta(days=11), 23, 59),
            link="https://example.com/open-source-meetup",
        ),
        _sample_event(
            title="冬季献血活动",
            summary="校医院联合血站开展无偿献血，献血前请先吃早餐。",
            description=(
                "冬季血库告急，欢迎符合条件的同学参与无偿献血。\n"
                "现场提供体检、献血证与纪念品，献血后请留观 15 分钟。"
            ),
            event_type=EventType.volunteer,
            publisher_type=PublisherType.organization,
            owner=accounts["校红十字会"],
            starts_at=_at(today + timedelta(days=15), 9),
            ends_at=_at(today + timedelta(days=16), 17),
            registration_deadline=_at(today + timedelta(days=12), 20),
            location="校医院一楼",
            link="https://example.com/blood-donation",
        ),
        _sample_event(
            title="跨年观影",
            summary="跨年夜露天电影，自带坐垫，现场提供热饮。",
            description=(
                "跨年夜我们一起看电影，片单由投票决定。\n"
                "23:30 开始入场，零点有倒计时活动。"
            ),
            event_type=EventType.sports,
            publisher_type=PublisherType.organization,
            owner=accounts["校学生会"],
            starts_at=_at(month_end, 22),
            ends_at=_at(month_end + timedelta(days=1), 0, 30),
            registration_deadline=_at(today - timedelta(days=2), 23, 59),
            location="田径场草坪",
            link="https://example.com/new-year-movie",
        ),
    ]


def _comment(
    event: Event, users: dict[str, User], nickname: str, content: str
) -> Comment:
    """示例评论绑定到实体账号，昵称取账号名，和线上评论行为保持一致。"""
    account = users[nickname]
    return Comment(
        event_id=event.id,
        user_id=account.id,
        nickname=account.full_name,
        content=content,
    )


def _build_comments(events: list[Event], users: dict[str, User]) -> list[Comment]:
    return [
        _comment(events[0], users, "王同学", "材料需要学院盖章，记得提前准备。"),
        _comment(events[0], users, "李同学", "去年在体育馆办的，今年换到活动中心了。"),
        _comment(events[2], users, "赵同学", "面试需要自带电脑吗？"),
        _comment(events[2], users, "桑梓学长", "不需要，现场有电脑，带上项目经历就行。"),
        _comment(events[5], users, "摄影社", "集合地点在校门口，别迟到。"),
        _comment(events[1], users, "陈同学", "讲座需要提前签到吗？"),
    ]


def _link_sample_event_owners(
    session: Session, accounts: dict[str, User]
) -> int:
    """给已存在的示例活动补上发布者归属，旧库不重建也能演示「我的发布」。"""
    changed = 0
    events = session.exec(
        select(Event).where(col(Event.is_sample).is_(True))
    ).all()
    for event in events:
        account = accounts.get(event.publisher_name)
        if account is not None and event.owner_id != account.id:
            event.owner_id = account.id
            session.add(event)
            changed += 1
    return changed


def seed(*, reset: bool = False) -> tuple[int, int]:
    with Session(engine) as session:
        # 先确保演示账号存在：即使示例活动已存在，也要能登录演示账号
        demo_users = _ensure_demo_users(session)
        if reset:
            existing = list(
                session.exec(
                    select(Event).where(col(Event.is_sample).is_(True))
                ).all()
            )
            for event in existing:
                session.delete(event)
            session.commit()
            logger.info("已清空 %d 条示例活动", len(existing))

        has_sample = session.exec(
            select(Event).where(col(Event.is_sample).is_(True))
        ).first()
        if has_sample is not None:
            linked = _link_sample_event_owners(session, demo_users)
            session.commit()
            logger.info(
                "检测到已有示例数据，跳过；需要重建请加 --reset（已归属 %d 条示例活动）",
                linked,
            )
            return 0, 0

        today = datetime.now(SHANGHAI).date()
        events = _build_events(today, demo_users)
        session.add_all(events)
        session.flush()
        comments = _build_comments(events, demo_users)
        session.add_all(comments)
        session.commit()
        return len(events), len(comments)


def main() -> None:
    parser = argparse.ArgumentParser(description="写入拾刻示例活动与评论")
    parser.add_argument("--reset", action="store_true", help="先清空示例数据再重建")
    args = parser.parse_args()
    event_count, comment_count = seed(reset=args.reset)
    if event_count:
        logger.info("已写入 %d 条示例活动、%d 条示例评论", event_count, comment_count)


if __name__ == "__main__":
    main()
