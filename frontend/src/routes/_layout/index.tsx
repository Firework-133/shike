import { useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useMemo } from "react"

import { EventsService } from "@/client"
import {
  MonthTimeline,
  TimelineLegend,
} from "@/components/Events/MonthTimeline"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  currentMonthKey,
  monthBounds,
  monthTitle,
  shiftMonth,
} from "@/lib/datetime"
import { deriveStatus } from "@/lib/eventMeta"
import { monthSearchSchema } from "@/lib/searchParams"

export const Route = createFileRoute("/_layout/")({
  component: TimelinePage,
  validateSearch: monthSearchSchema,
  head: () => ({
    meta: [{ title: "时间轴 · 拾刻" }],
  }),
})

// 时间轴一次只取一个月：区间重叠条件由后端算，前端只管把跨界活动裁到本月网格里。
function TimelinePage() {
  const { month } = Route.useSearch()
  const navigate = useNavigate()
  const activeMonth = month ?? currentMonthKey()
  const bounds = useMemo(() => monthBounds(activeMonth), [activeMonth])
  const now = new Date()

  const eventsQuery = useQuery({
    queryKey: ["timeline", activeMonth],
    queryFn: async () => {
      const response = await EventsService.readEvents({
        query: {
          from: bounds.from,
          to: bounds.to,
          sort: "start_asc",
          limit: 100,
        },
      })
      return response.data
    },
  })

  const events = eventsQuery.data?.data ?? []
  const openCount = events.filter((event) => {
    const status = deriveStatus(event, now)
    return status === "open" || status === "soon"
  }).length

  const goToMonth = (target: string) => {
    navigate({ to: "/", search: { month: target }, replace: true })
  }

  return (
    <section className="space-y-6">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
          时间轴
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
          这周，校园里有什么事？
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          学院、学生组织与个人发布的活动都收在这里，先看什么时候开始、什么时候截止。
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-0.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="上个月"
            onClick={() => goToMonth(shiftMonth(activeMonth, -1))}
            className="h-7 w-7 text-muted-foreground"
          >
            ‹
          </Button>
          <span className="min-w-24 text-center text-sm font-medium tabular-nums">
            {monthTitle(activeMonth)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="下个月"
            onClick={() => goToMonth(shiftMonth(activeMonth, 1))}
            className="h-7 w-7 text-muted-foreground"
          >
            ›
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={activeMonth === currentMonthKey()}
          onClick={() => navigate({ to: "/", search: {}, replace: true })}
        >
          回到本月
        </Button>
        {eventsQuery.data && (
          <p className="text-xs text-muted-foreground tabular-nums">
            本月 {events.length} 个活动 · {openCount} 个还能报名
          </p>
        )}
      </div>

      {eventsQuery.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : eventsQuery.isError ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            时间轴加载失败，请稍后重试。
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => eventsQuery.refetch()}
          >
            重新加载
          </Button>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
          <p className="text-base font-medium">这个月还没有活动</p>
          <p className="mt-1 text-sm text-muted-foreground">
            换个月份看看，或者把你知道的校园活动发布上来。
          </p>
          <Button
            size="sm"
            className="mt-4 bg-ink-teal text-white hover:bg-ink-teal/90"
            onClick={() => navigate({ to: "/publish" })}
          >
            发布活动
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <MonthTimeline
            month={activeMonth}
            events={events}
            now={now}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TimelineLegend />
        <p className="text-[11px] text-muted-foreground">
          菱形是报名截止日，条形是活动持续区间，◀ ▶ 表示活动跨月延续。
        </p>
      </div>
    </section>
  )
}
