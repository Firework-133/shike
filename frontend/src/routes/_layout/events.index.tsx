import { useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useRef } from "react"

import { EventsService } from "@/client"
import { EventCard } from "@/components/Events/EventCard"
import { FilterBar } from "@/components/Events/FilterBar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { type EventListSearch, eventListSearchSchema } from "@/lib/searchParams"

const PAGE_SIZE = 12
const SKELETON_COUNT = 6

export const Route = createFileRoute("/_layout/events/")({
  validateSearch: eventListSearchSchema,
  component: EventsPage,
  head: () => ({
    meta: [{ title: "全部活动 · 拾刻" }],
  }),
})

function EventsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const listTopRef = useRef<HTMLDivElement>(null)

  const page = search.page ?? 1
  const sort = search.sort ?? "start_asc"

  const eventsQuery = useQuery({
    queryKey: [
      "events",
      "list",
      search.q ?? "",
      search.type ?? "",
      search.publisher ?? "",
      search.audience ?? "",
      sort,
      page,
    ],
    queryFn: async () => {
      const response = await EventsService.readEvents({
        query: {
          q: search.q,
          event_type: search.type,
          publisher_type: search.publisher,
          audience_scope: search.audience,
          sort,
          skip: (page - 1) * PAGE_SIZE,
          limit: PAGE_SIZE,
        },
      })
      return response.data
    },
  })

  const events = eventsQuery.data?.data ?? []
  const count = eventsQuery.data?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  const hasFilters =
    Boolean(search.q) ||
    search.type !== undefined ||
    search.publisher !== undefined ||
    search.audience !== undefined ||
    (search.sort !== undefined && search.sort !== "start_asc")

  const updateFilter = (
    patch: Partial<Pick<EventListSearch, "q" | "type" | "publisher" | "sort">>,
  ) => {
    navigate({
      to: "/events",
      search: (prev) => ({ ...prev, ...patch, page: 1 }),
      replace: true,
    })
  }

  const clearFilters = () => {
    navigate({ to: "/events", search: {}, replace: true })
  }

  const goPage = (next: number) => {
    const target = Math.min(Math.max(next, 1), totalPages)
    navigate({
      to: "/events",
      search: (prev) => ({ ...prev, page: target }),
      replace: true,
    })
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  // 手改 URL 或删改条件后 page 可能超出范围，拉回最后一页，避免停在空列表
  useEffect(() => {
    if (!eventsQuery.data) return
    if (page > totalPages) {
      navigate({
        to: "/events",
        search: (prev) => ({ ...prev, page: totalPages }),
        replace: true,
      })
    }
  }, [eventsQuery.data, page, totalPages, navigate])

  return (
    <section className="space-y-6">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
          活动
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
          全部活动
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          按时间排好的校园活动，先看什么时候开始、什么时候截止。
        </p>
      </header>

      <FilterBar
        q={search.q}
        type={search.type}
        publisher={search.publisher}
        sort={search.sort}
        hasFilters={hasFilters}
        onQChange={(q) => updateFilter({ q })}
        onTypeChange={(type) => updateFilter({ type })}
        onPublisherChange={(publisher) => updateFilter({ publisher })}
        onSortChange={(sortValue) => updateFilter({ sort: sortValue })}
        onClear={clearFilters}
      />

      <div ref={listTopRef} className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p
            className="text-sm text-muted-foreground tabular-nums"
            aria-live="polite"
          >
            {eventsQuery.isPending
              ? "正在加载活动…"
              : eventsQuery.isError
                ? "活动数量暂时无法加载"
                : `共 ${count} 个活动`}
          </p>
          {eventsQuery.data && count > 0 && (
            <p className="text-xs text-muted-foreground tabular-nums">
              第 {page} / {totalPages} 页
            </p>
          )}
        </div>

        {eventsQuery.isPending ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
              <div
                key={index}
                className="space-y-3 rounded-lg border border-rule bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <div className="space-y-2 pt-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-2/5" />
                </div>
              </div>
            ))}
          </div>
        ) : eventsQuery.isError ? (
          <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
            <p className="text-base font-medium">活动加载失败，请稍后重试</p>
            <p className="mt-1 text-sm text-muted-foreground">
              可能是网络或服务暂时不可用。
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              disabled={eventsQuery.isFetching}
              onClick={() => eventsQuery.refetch()}
            >
              {eventsQuery.isFetching ? "重试中…" : "重试"}
            </Button>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
            <p className="text-base font-medium">没有找到符合条件的活动</p>
            <p className="mt-1 text-sm text-muted-foreground">
              换个关键词或放宽筛选条件试试，也许活动还没发布出来。
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              disabled={!hasFilters}
              onClick={clearFilters}
            >
              清除筛选
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={{
                  ...event,
                  location: event.location ?? "",
                  audience_scope: event.audience_scope ?? "all",
                }}
              />
            ))}
          </div>
        )}

        {eventsQuery.data && count > 0 && (
          <nav
            aria-label="分页"
            className="flex flex-wrap items-center justify-center gap-3 pt-2"
          >
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goPage(page - 1)}
            >
              上一页
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">
              第 {page} / {totalPages} 页
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => goPage(page + 1)}
            >
              下一页
            </Button>
          </nav>
        )}
      </div>
    </section>
  )
}
