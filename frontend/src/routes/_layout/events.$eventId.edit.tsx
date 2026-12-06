import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import type { AxiosError } from "axios"
import { type ReactNode, useEffect } from "react"

import { EventsService } from "@/client"
import { PublishForm } from "@/components/Events/PublishForm"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout/events/$eventId/edit")({
  component: EventEditPage,
  head: () => ({
    meta: [{ title: "编辑活动 · 拾刻" }],
  }),
})

// 与详情页同样的判断：404 与 422 在用户看来都是「活动不存在」。
function isEventMissing(error: unknown): boolean {
  const status = (error as AxiosError | undefined)?.response?.status
  return status === 404 || status === 422
}

function EventEditPage() {
  const { eventId } = Route.useParams()
  const { user, isAuthenticated, isBootstrapping } = useAuth()
  const navigate = useNavigate()

  // 未登录时先回登录页，登录成功后凭 redirect 回到本页继续编辑。
  useEffect(() => {
    if (!isBootstrapping && !isAuthenticated) {
      void navigate({
        to: "/login",
        search: { redirect: `/events/${eventId}/edit` },
      })
    }
  }, [eventId, isAuthenticated, isBootstrapping, navigate])

  const eventQuery = useQuery({
    queryKey: ["event", eventId],
    queryFn: async () => {
      const response = await EventsService.readEvent({
        path: { event_id: eventId },
      })
      return response.data
    },
    // 登录态未确认前不发请求，避免匿名请求触发全局 401 跳转。
    enabled: isAuthenticated,
    retry: (failureCount, error) => !isEventMissing(error) && failureCount < 1,
  })

  if (isBootstrapping || !isAuthenticated || eventQuery.isPending) {
    return <EventEditSkeleton />
  }

  if (eventQuery.isError) {
    if (isEventMissing(eventQuery.error)) {
      return (
        <EditFeedback
          title="活动不存在"
          description="这个活动可能已被删除，或者链接里的活动编号不正确。"
          action={
            <Button asChild variant="outline" className="mt-5">
              <Link to="/events">返回全部活动</Link>
            </Button>
          }
        />
      )
    }
    return (
      <EditFeedback
        title="活动加载失败"
        description="网络或服务暂时不可用，请稍后再试。"
        action={
          <Button
            variant="outline"
            className="mt-5"
            disabled={eventQuery.isFetching}
            onClick={() => void eventQuery.refetch()}
          >
            {eventQuery.isFetching ? "重试中…" : "重试"}
          </Button>
        }
      />
    )
  }

  const event = eventQuery.data
  // 只有发布者本人或超管能进入编辑表单，与详情页按钮的显示条件一致。
  const canEdit = user?.id === event.owner_id || Boolean(user?.is_superuser)

  if (!canEdit) {
    return (
      <EditFeedback
        title="没有权限编辑这个活动"
        description="只有活动发布者或管理员可以修改活动内容。"
        action={
          <Button asChild variant="outline" className="mt-5">
            <Link to="/events/$eventId" params={{ eventId }}>
              返回活动详情
            </Link>
          </Button>
        }
      />
    )
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-8">
      <Link
        to="/events/$eventId"
        params={{ eventId }}
        className="inline-flex items-center text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
      >
        ← 返回活动详情
      </Link>
      <header className="space-y-2">
        <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
          编辑
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
          编辑活动
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          保存后会立即同步到时间轴和活动详情。
        </p>
      </header>
      <PublishForm event={event} />
    </section>
  )
}

function EditFeedback({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action: ReactNode
}) {
  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
        <p className="text-lg font-semibold text-ink">{title}</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          {description}
        </p>
        {action}
      </div>
    </section>
  )
}

function EventEditSkeleton() {
  return (
    <section
      className="mx-auto w-full max-w-3xl space-y-6"
      aria-busy="true"
      aria-label="正在加载活动"
    >
      <Skeleton className="h-4 w-28" />
      <div className="space-y-2">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-64 w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </section>
  )
}
