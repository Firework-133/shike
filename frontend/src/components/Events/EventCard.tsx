import { Link } from "@tanstack/react-router"
import { formatEventRange, relativeDeadline } from "@/lib/datetime"
import {
  EVENT_TYPE_META,
  type EventTypeValue,
  PUBLISHER_TYPE_META,
  type PublisherTypeValue,
} from "@/lib/eventMeta"
import { cn } from "@/lib/utils"

import { StatusBadge } from "./StatusBadge"

export type EventCardLike = {
  id: string
  title: string
  summary?: string | null
  event_type: string
  publisher_type: string
  publisher_name: string
  audience_scope: string
  audience_text?: string | null
  starts_at: string
  ends_at: string
  registration_deadline: string
  location: string
  is_sample?: boolean
}

/** 列表卡片：一眼看到「干什么、谁办的、什么时候、能不能报」 */
export function EventCard({
  event,
  className,
}: {
  event: EventCardLike
  className?: string
}) {
  const typeMeta =
    EVENT_TYPE_META[event.event_type as EventTypeValue] ?? EVENT_TYPE_META.other
  const publisherMeta =
    PUBLISHER_TYPE_META[event.publisher_type as PublisherTypeValue] ??
    PUBLISHER_TYPE_META.individual

  return (
    <Link
      to="/events/$eventId"
      params={{ eventId: event.id }}
      className={cn(
        "group flex h-full flex-col gap-3 rounded-lg border border-[#E6E2D9] bg-white/60 p-4 transition-colors duration-150 hover:border-[#C9C3B5] hover:bg-white",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B6B6B]">
          <span
            className={cn(
              "rounded-full border px-1.5 py-px text-[10px]",
              typeMeta.badge,
            )}
          >
            {typeMeta.label}
          </span>
          <span
            className={cn(
              "rounded-full border px-1.5 py-px text-[10px]",
              publisherMeta.badge,
            )}
          >
            {publisherMeta.label}
          </span>
          <span className="truncate">{event.publisher_name}</span>
        </div>
        <StatusBadge event={event} />
      </div>

      <div className="space-y-1">
        <h2 className="line-clamp-2 text-[15px] font-medium leading-snug text-[#1B1B1B]">
          {event.title}
        </h2>
        {event.summary && (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-[#6B6B6B]">
            {event.summary}
          </p>
        )}
      </div>

      <dl className="mt-auto space-y-1 text-[12px] text-[#4A4A4A]">
        <div className="flex items-baseline gap-2">
          <dt className="shrink-0 text-[#8A8578]">时间</dt>
          <dd className="tabular-nums">
            {formatEventRange(event.starts_at, event.ends_at)}
          </dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="shrink-0 text-[#8A8578]">地点</dt>
          <dd className="truncate">{event.location}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="shrink-0 text-[#8A8578]">报名</dt>
          <dd className="truncate">
            <span className="text-[#C8462F]">
              {relativeDeadline(event.registration_deadline)}
            </span>
            <span className="text-[#8A8578]"> · {event.publisher_name}</span>
          </dd>
        </div>
      </dl>
    </Link>
  )
}
