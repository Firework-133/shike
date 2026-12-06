import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"

import { type EventPublic, EventsService } from "@/client"
import { EventCard } from "@/components/Events/EventCard"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/my-events")({
  component: MyEventsPage,
  head: () => ({
    meta: [{ title: "我的发布 · 拾刻" }],
  }),
})

function MyEventsPage() {
  const { isAuthenticated, isBootstrapping } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [pendingDelete, setPendingDelete] = useState<EventPublic | null>(null)

  // 未登录先回登录页，登录成功后凭 redirect 回到「我的发布」。
  useEffect(() => {
    if (!isBootstrapping && !isAuthenticated) {
      void navigate({ to: "/login", search: { redirect: "/my-events" } })
    }
  }, [isAuthenticated, isBootstrapping, navigate])

  const eventsQuery = useQuery({
    queryKey: ["my-events"],
    queryFn: async () => {
      const response = await EventsService.readMyEvents({
        query: { sort: "start_asc", limit: 100 },
      })
      return response.data
    },
    enabled: isAuthenticated,
  })

  const deleteMutation = useMutation({
    mutationFn: async (eventId: string) => {
      await EventsService.deleteEvent({ path: { event_id: eventId } })
    },
    onSuccess: () => {
      showSuccessToast("活动已删除")
      void queryClient.invalidateQueries({ queryKey: ["my-events"] })
      setPendingDelete(null)
    },
    onError: (error) => {
      handleError.call(showErrorToast, error)
    },
  })

  if (isBootstrapping || !isAuthenticated) {
    return <MyEventsSkeleton />
  }

  const events = eventsQuery.data?.data ?? []
  const count = eventsQuery.data?.count ?? 0

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
            管理
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
            我的发布
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            这里只列出你自己发布的活动，可以随时查看、编辑或删除。
          </p>
        </div>
        <Button asChild className="bg-ink-teal text-white hover:bg-ink-teal/90">
          <Link to="/publish">发布活动</Link>
        </Button>
      </header>

      {eventsQuery.isPending ? (
        <MyEventsGridSkeleton />
      ) : eventsQuery.isError ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
          <p className="text-base font-medium">我的发布加载失败，请稍后重试</p>
          <p className="mt-1 text-sm text-muted-foreground">
            可能是网络或服务暂时不可用。
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            disabled={eventsQuery.isFetching}
            onClick={() => void eventsQuery.refetch()}
          >
            {eventsQuery.isFetching ? "重试中…" : "重试"}
          </Button>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
          <p className="text-base font-medium">你还没有发布过活动</p>
          <p className="mt-1 text-sm text-muted-foreground">
            把第一个校园活动发到时间轴上吧。
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/publish">发布活动</Link>
          </Button>
        </div>
      ) : (
        <>
          <p
            className="text-sm text-muted-foreground tabular-nums"
            aria-live="polite"
          >
            共 {count} 个活动
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <div key={event.id} className="flex flex-col gap-2 self-start">
                <EventCard
                  event={{
                    ...event,
                    location: event.location ?? "",
                    audience_scope: event.audience_scope ?? "all",
                  }}
                />
                <div className="flex items-center gap-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/events/$eventId" params={{ eventId: event.id }}>
                      查看
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link
                      to="/events/$eventId/edit"
                      params={{ eventId: event.id }}
                    >
                      编辑
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto text-cinnabar hover:text-cinnabar"
                    onClick={() => setPendingDelete(event)}
                  >
                    删除
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除这个活动？</DialogTitle>
            <DialogDescription>
              {pendingDelete
                ? "「" +
                  pendingDelete.title +
                  "」删除后无法恢复，活动详情与评论也会一并删除。"
                : "删除后无法恢复。"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingDelete(null)}
              disabled={deleteMutation.isPending}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!pendingDelete) return
                deleteMutation.mutate(pendingDelete.id)
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "删除中…" : "删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function MyEventsSkeleton() {
  return (
    <section
      className="space-y-6"
      aria-busy="true"
      aria-label="正在加载我的发布"
    >
      <div className="space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <MyEventsGridSkeleton />
    </section>
  )
}

function MyEventsGridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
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
  )
}
