import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  createFileRoute,
  Link,
  Outlet,
  useMatch,
  useNavigate,
} from "@tanstack/react-router"
import type { AxiosError } from "axios"
import { type ReactNode, useState } from "react"

import { EventsService } from "@/client"
import { CommentSection } from "@/components/Events/CommentSection"
import { StatusBadge } from "@/components/Events/StatusBadge"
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
import {
  formatDateTime,
  formatEventRange,
  relativeDeadline,
} from "@/lib/datetime"
import {
  audienceScopeLabel,
  EVENT_TYPE_META,
  type EventTypeValue,
  PUBLISHER_TYPE_META,
  type PublisherTypeValue,
} from "@/lib/eventMeta"
import { cn } from "@/lib/utils"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/events/$eventId")({
  component: EventDetailPage,
  head: () => ({
    meta: [{ title: "活动详情 · 拾刻" }],
  }),
})

// 后端把 event_id 声明为 UUID，格式不合法的链接会在参数校验阶段直接 422；
// 对用户来说这和 404 一样是「活动不存在」，只有 5xx 与网络错误才值得给「重试」。
function isEventMissing(error: unknown): boolean {
  const status = (error as AxiosError | undefined)?.response?.status
  return status === 404 || status === 422
}

function BadgePill({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        className,
      )}
    >
      {children}
    </span>
  )
}

// 编辑页挂在 /events/$eventId 下：父级必须渲染 Outlet 子路由才有出口，
// 而详情内容和编辑表单不该同时出现，所以命中编辑路由时只渲染子路由。
function EventDetailPage() {
  const editMatch = useMatch({
    from: "/_layout/events/$eventId/edit",
    shouldThrow: false,
  })
  return editMatch ? <Outlet /> : <EventDetailContent />
}

function EventDetailContent() {
  const { eventId } = Route.useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const eventQuery = useQuery({
    queryKey: ["event", eventId],
    queryFn: async () => {
      const response = await EventsService.readEvent({
        path: { event_id: eventId },
      })
      return response.data
    },
    // 默认重试 3 次会让 404 兜底晚好几秒才出现，这里只对临时故障重试一次
    retry: (failureCount, error) => !isEventMissing(error) && failureCount < 1,
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await EventsService.deleteEvent({ path: { event_id: eventId } })
    },
    onSuccess: () => {
      showSuccessToast("活动已删除")
      setConfirmOpen(false)
      // 活动已经不存在，详情缓存直接移除，避免返回时闪出旧内容。
      queryClient.removeQueries({ queryKey: ["event", eventId] })
      void queryClient.invalidateQueries()
      void navigate({ to: "/my-events" })
    },
    onError: (error) => {
      handleError.call(showErrorToast, error)
    },
  })

  if (eventQuery.isPending) {
    return <EventDetailSkeleton />
  }

  if (eventQuery.isError) {
    if (isEventMissing(eventQuery.error)) {
      return <EventNotFound />
    }
    return (
      <EventLoadError
        isRetrying={eventQuery.isFetching}
        onRetry={() => void eventQuery.refetch()}
      />
    )
  }

  const event = eventQuery.data
  // 超管可以管理任何活动，普通用户只能管理自己发布的。
  const canManage = user?.id === event.owner_id || Boolean(user?.is_superuser)
  const typeMeta =
    EVENT_TYPE_META[event.event_type as EventTypeValue] ?? EVENT_TYPE_META.other
  const publisherMeta =
    PUBLISHER_TYPE_META[event.publisher_type as PublisherTypeValue] ??
    PUBLISHER_TYPE_META.individual
  const now = new Date()
  const deadlinePassed =
    new Date(event.registration_deadline).getTime() <= now.getTime()
  const deadlineRelative = relativeDeadline(event.registration_deadline, now)

  return (
    <article className="mx-auto w-full max-w-3xl space-y-8">
      <Link
        to="/events"
        className="inline-flex items-center text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
      >
        ← 返回全部活动
      </Link>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <BadgePill className={typeMeta.badge}>{typeMeta.label}</BadgePill>
          <BadgePill className={publisherMeta.badge}>
            {publisherMeta.label}
          </BadgePill>
          <BadgePill className="border-rule bg-paper text-ink-soft">
            {audienceScopeLabel(event.audience_scope ?? "all")}
          </BadgePill>
          <StatusBadge event={event} size="md" />
          {event.is_sample && (
            <BadgePill className="border-rule bg-paper text-ink-soft">
              示例数据
            </BadgePill>
          )}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 flex-1 text-balance break-words text-3xl font-semibold tracking-tight text-ink md:text-4xl">
            {event.title}
          </h1>
          {canManage && (
            <div className="flex shrink-0 items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/events/$eventId/edit" params={{ eventId: event.id }}>
                  编辑
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-cinnabar hover:text-cinnabar"
                onClick={() => setConfirmOpen(true)}
              >
                删除
              </Button>
            </div>
          )}
        </div>
        {event.summary && (
          <p className="text-base leading-relaxed text-ink-soft">
            {event.summary}
          </p>
        )}
      </header>

      <dl className="grid gap-x-6 gap-y-5 rounded-lg border border-border bg-card p-5 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">活动时间</dt>
          <dd className="text-sm text-ink tabular-nums">
            <p>{formatEventRange(event.starts_at, event.ends_at)}</p>
            <p className="text-xs text-muted-foreground">
              起 {formatDateTime(event.starts_at)} · 止{" "}
              {formatDateTime(event.ends_at)}
            </p>
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-muted-foreground">报名截止</dt>
          <dd className="text-sm text-ink tabular-nums">
            {formatDateTime(event.registration_deadline)}
            <span
              className={cn(
                "ml-1 text-xs",
                deadlinePassed ? "text-cinnabar" : "text-muted-foreground",
              )}
            >
              （{deadlineRelative}）
            </span>
          </dd>
        </div>
        {event.location && (
          <div className="space-y-1">
            <dt className="text-xs text-muted-foreground">地点</dt>
            <dd className="break-words text-sm text-ink">{event.location}</dd>
          </div>
        )}
        <div className="space-y-1">
          <dt className="text-xs text-muted-foreground">面向</dt>
          <dd className="text-sm text-ink">
            {audienceScopeLabel(event.audience_scope ?? "all")}
            {event.audience_text && (
              <span className="text-ink-soft"> · {event.audience_text}</span>
            )}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-muted-foreground">发布者</dt>
          <dd className="text-sm text-ink">{event.publisher_name}</dd>
        </div>
      </dl>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">活动介绍</h2>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink-soft">
          {event.description}
        </p>
        {event.link && (
          <Button asChild variant="outline">
            <a href={event.link} target="_blank" rel="noreferrer noopener">
              查看活动详情 ↗
            </a>
          </Button>
        )}
      </div>

      <div className="border-t border-rule pt-8">
        <CommentSection eventId={event.id} />
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除这个活动？</DialogTitle>
            <DialogDescription>
              「{event.title}」删除后无法恢复，活动详情与评论也会一并删除。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={deleteMutation.isPending}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "删除中…" : "删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  )
}

function EventDetailSkeleton() {
  return (
    <section
      className="mx-auto w-full max-w-3xl space-y-8"
      aria-busy="true"
      aria-label="正在加载活动详情"
    >
      <Skeleton className="h-4 w-28" />
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-12 rounded-full" />
        </div>
        <Skeleton className="h-9 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <Skeleton className="h-44 w-full rounded-lg" />
      <div className="space-y-2">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
    </section>
  )
}

function EventNotFound() {
  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
        <p className="text-lg font-semibold text-ink">活动不存在</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          这个活动可能已被删除，或者链接里的活动编号不正确。回到列表看看其他活动吧。
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/events">返回全部活动</Link>
        </Button>
      </div>
    </section>
  )
}

function EventLoadError({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean
  onRetry: () => void
}) {
  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
        <p className="text-lg font-semibold text-ink">活动加载失败</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          网络或服务暂时不可用，请稍后再试。
        </p>
        <Button
          variant="outline"
          className="mt-5"
          disabled={isRetrying}
          onClick={onRetry}
        >
          {isRetrying ? "重试中…" : "重试"}
        </Button>
      </div>
    </section>
  )
}
