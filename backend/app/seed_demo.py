"""写入 PLAN §4.10 的示例活动与评论。

用法：
    uv run python -m app.seed_demo          # 已有示例数据时跳过
    uv run python -m app.seed_demo --reset  # 清空示例数据后重建
"""

import argparse
import logging
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlmodel import Session, col, select

from app.core.db import engine
from app.models import AudienceScope, Comment, Event, EventType, PublisherType

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

SHANGHAI = ZoneInfo("Asia/Shanghai")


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
    publisher_name: str,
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
        publisher_name=publisher_name,
        audience_scope=audience_scope,
        audience_text=audience_text,
        starts_at=starts_at,
        ends_at=ends_at,
        registration_deadline=registration_deadline,
        location=location,
        link=link,
        is_sample=True,
    )


def _build_events(today: date) -> list[Event]:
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
            publisher_name="计算机学院",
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
            publisher_name="人工智能学院",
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
            publisher_name="桑梓实验室",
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
            publisher_name="校青年志愿者协会",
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
            publisher_name="教务处",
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
            publisher_name="摄影社",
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
            publisher_name="陈同学",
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
            publisher_name="校学生会",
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
            publisher_name="王同学",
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
            publisher_name="周同学",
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
            publisher_name="校红十字会",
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
            publisher_name="校学生会",
            starts_at=_at(month_end, 22),
            ends_at=_at(month_end + timedelta(days=1), 0, 30),
            registration_deadline=_at(today - timedelta(days=2), 23, 59),
            location="田径场草坪",
            link="https://example.com/new-year-movie",
        ),
    ]


def _build_comments(events: list[Event]) -> list[Comment]:
    return [
        Comment(
            event_id=events[0].id,
            nickname="王同学",
            content="材料需要学院盖章，记得提前准备。",
        ),
        Comment(
            event_id=events[0].id,
            nickname="李同学",
            content="去年在体育馆办的，今年换到活动中心了。",
        ),
        Comment(
            event_id=events[2].id,
            nickname="赵同学",
            content="面试需要自带电脑吗？",
        ),
        Comment(
            event_id=events[2].id,
            nickname="桑梓学长",
            content="不需要，现场有电脑，带上项目经历就行。",
        ),
        Comment(
            event_id=events[5].id,
            nickname="摄影社",
            content="集合地点在校门口，别迟到。",
        ),
        Comment(
            event_id=events[1].id,
            nickname="陈同学",
            content="讲座需要提前签到吗？",
        ),
    ]


def seed(*, reset: bool = False) -> tuple[int, int]:
    with Session(engine) as session:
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
            logger.info("检测到已有示例数据，跳过；需要重建请加 --reset")
            return 0, 0

        today = datetime.now(SHANGHAI).date()
        events = _build_events(today)
        session.add_all(events)
        session.flush()
        comments = _build_comments(events)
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
