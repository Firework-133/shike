import { Link } from "@tanstack/react-router"
import {
  deadlineCol,
  formatDateShort,
  formatDateTime,
  formatEventRange,
  type monthDays,
  monthSpan,
} from "@/lib/datetime"
import {
  deriveStatus,
  EVENT_TYPE_META,
  type EventTypeValue,
  PUBLISHER_TYPE_META,
  type PublisherTypeValue,
} from "@/lib/eventMeta"
import { cn } from "@/lib/utils"

// 时间轴只依赖字段结构，不依赖生成客户端的精确类型，便于单独复用
export type TimelineEventLike = {
  id: string
  title: string
  event_type: string
  publisher_type: string
  publisher_name: string
  starts_at: string
  ends_at: string
  registration_deadline: string
  is_sample?: boolean
}

type Day = ReturnType<typeof monthDays>[number]

export const TIMELINE_COLUMNS =
  "grid grid-cols-[200px_1fr] md:grid-cols-[240px_1fr]"

export function TimelineRow({
  event,
  month,
  days,
}: {
  event: TimelineEventLike
  month: string
  days: Day[]
}) {
  const span = monthSpan(event.starts_at, event.ends_at, month, days.length)
  if (!span) return null

  const deadlineColumn = deadlineCol(
    event.registration_deadline,
    month,
    days.length,
  )
  const typeMeta =
    EVENT_TYPE_META[event.event_type as EventTypeValue] ?? EVENT_TYPE_META.other
  const publisherMeta =
    PUBLISHER_TYPE_META[event.publisher_type as PublisherTypeValue] ??
    PUBLISHER_TYPE_META.individual
  const ended = deriveStatus(event) === "ended"
  const dayColumns = {
    gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
  }

  return (
    <div
      className={cn(
        TIMELINE_COLUMNS,
        "group min-h-[56px] border-b border-[#E6E2D9] transition-colors last:border-b-0 hover:bg-[#F3F1EA]/70",
        ended && "opacity-60",
      )}
    >
      <Link
        to="/events/$eventId"
        params={{ eventId: event.id }}
        className="flex min-w-0 flex-col justify-center gap-0.5 px-3 py-1.5"
      >
        <div className="flex items-center gap-1 overflow-hidden text-[11px] text-[#6B6B6B]">
          <span
            className={cn(
              "shrink-0 rounded-full border px-1.5 py-px text-[10px]",
              typeMeta.badge,
            )}
          >
            {typeMeta.label}
          </span>
          <span
            className={cn(
              "shrink-0 rounded-full border px-1.5 py-px text-[10px]",
              publisherMeta.badge,
            )}
          >
            {publisherMeta.label}
          </span>
          <span className="truncate">{event.publisher_name}</span>
          {event.is_sample && (
            <span className="shrink-0 rounded-sm border border-[#D8D4C9] px-1 text-[9px] text-[#8A8578]">
              示例
            </span>
          )}
        </div>
        <div
          className="line-clamp-2 text-[13px] font-medium leading-tight text-[#1B1B1B]"
          title={event.title}
        >
          {event.title}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#6B6B6B] tabular-nums">
          <span>{formatEventRange(event.starts_at, event.ends_at)}</span>
          {deadlineColumn === null && (
            <span className="text-[#C8462F]">
              报名截止 {formatDateShort(event.registration_deadline)}
            </span>
          )}
        </div>
      </Link>

      <div className="relative min-w-0 pr-2">
        <div className="relative grid h-4" style={dayColumns}>
          {deadlineColumn !== null && (
            <div
              className="flex items-center justify-center"
              style={{
                gridColumn: `${deadlineColumn} / ${deadlineColumn + 1}`,
              }}
              title={`报名截止 ${formatDateTime(event.registration_deadline)}`}
            >
              <span className="h-1.5 w-1.5 rotate-45 bg-[#C8462F]" />
            </div>
          )}
        </div>
        <div className="relative mb-1.5 grid h-7" style={dayColumns}>
          <div
            className={cn(
              "relative h-7 rounded-[4px] transition-[filter] group-hover:brightness-105",
              typeMeta.bar,
            )}
            style={{ gridColumn: `${span.startCol} / ${span.endCol + 1}` }}
            title={`${typeMeta.label}｜${formatEventRange(event.starts_at, event.ends_at)}`}
          >
            {span.clippedStart && (
              <span className="absolute left-0.5 top-1/2 -translate-y-1/2 text-[9px] leading-none text-white/90">
                ◀
              </span>
            )}
            {span.clippedEnd && (
              <span className="absolute right-0.5 top-1/2 -translate-y-1/2 text-[9px] leading-none text-white/90">
                ▶
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
