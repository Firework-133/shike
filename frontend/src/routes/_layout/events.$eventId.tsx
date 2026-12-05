import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/_layout/events/$eventId")({
  component: EventDetailPage,
  head: () => ({
    meta: [{ title: "活动详情 · 拾刻" }],
  }),
})

function EventDetailPage() {
  const { eventId } = Route.useParams()

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">活动详情</h1>
        <p className="text-sm text-muted-foreground">
          活动 ID：
          <span className="font-mono text-xs tabular-nums">{eventId}</span>
        </p>
      </header>
      <div className="min-h-[240px] rounded-lg border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">详情内容占位。</p>
      </div>
    </section>
  )
}
