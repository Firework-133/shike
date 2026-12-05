import { monthDays, todayKey, weekdayLabel } from "@/lib/datetime"
import {
  EVENT_TYPE_META,
  EVENT_TYPE_OPTIONS,
  type EventTypeValue,
} from "@/lib/eventMeta"
import { cn } from "@/lib/utils"

import {
  TIMELINE_COLUMNS,
  type TimelineEventLike,
  TimelineRow,
} from "./TimelineRow"

export function TimelineLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B6B6B]">
      {EVENT_TYPE_OPTIONS.map((option) => (
        <span key={option.value} className="inline-flex items-center gap-1">
          <span
            className={cn(
              "h-2 w-2 rounded-[2px]",
              EVENT_TYPE_META[option.value as EventTypeValue].bar,
            )}
          />
          {option.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1">
        <span className="h-1.5 w-1.5 rotate-45 bg-[#C8462F]" />
        报名截止
      </span>
    </div>
  )
}

/**
 * 横向月视图：左栏信息 + 右栏按天分列的甘特式网格（PLAN §4.7）。
 * 行内两条轨道：上轨道放报名截止标记，下轨道放活动条，两者语义不同不合并。
 */
export function MonthTimeline({
  month,
  events,
  now = new Date(),
}: {
  month: string
  events: TimelineEventLike[]
  now?: Date
}) {
  const days = monthDays(month)
  const today = todayKey(now)
  const todayColumn = today.startsWith(month) ? Number(today.slice(8)) : null
  const dayColumns = {
    gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
  }

  return (
    <div className="min-w-[680px] overflow-hidden rounded-lg border border-[#E6E2D9] bg-white/50">
      <div
        className={cn(
          TIMELINE_COLUMNS,
          "sticky top-0 z-10 border-b border-[#E6E2D9] bg-[#FAF9F6]",
        )}
      >
        <div className="flex items-end px-3 pb-1.5 pt-2 text-xs text-[#8A8578]">
          活动
        </div>
        <div className="relative grid pr-2" style={dayColumns}>
          {days.map((day) => (
            <div
              key={day.day}
              className={cn(
                "flex flex-col items-center gap-0.5 py-1",
                day.isWeekend && "bg-[#F1EEE6]/70",
                todayColumn === day.day && "bg-[#E8F0F0]",
              )}
            >
              <span className="text-[9px] leading-none text-[#8A8578]">
                {weekdayLabel(day.weekday)}
              </span>
              <span
                className={cn(
                  "min-w-4 rounded-full px-1 text-center text-[11px] leading-4 tabular-nums",
                  todayColumn === day.day
                    ? "bg-[#2F5D62] font-medium text-white"
                    : "text-[#4A4A4A]",
                )}
              >
                {day.day}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10">
          <div className={cn(TIMELINE_COLUMNS, "h-full")}>
            <div />
            <div className="relative mr-2 grid" style={dayColumns}>
              {days.map((day) =>
                day.isWeekend ? (
                  <div
                    key={day.day}
                    className="bg-[#E6E2D9]/25"
                    style={{
                      gridColumn: `${day.day} / ${day.day + 1}`,
                      gridRow: 1,
                    }}
                  />
                ) : null,
              )}
              {todayColumn !== null && (
                <div
                  className="border-l border-dashed border-[#C8462F]/70"
                  style={{
                    gridColumn: `${todayColumn} / ${todayColumn + 1}`,
                    gridRow: 1,
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {events.map((event) => (
          <TimelineRow key={event.id} event={event} month={month} days={days} />
        ))}
      </div>
    </div>
  )
}
