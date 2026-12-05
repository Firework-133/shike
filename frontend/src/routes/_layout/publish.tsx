import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/_layout/publish")({
  component: PublishPage,
  head: () => ({
    meta: [{ title: "发布活动 · 拾刻" }],
  }),
})

function PublishPage() {
  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">发布活动</h1>
        <p className="text-muted-foreground">
          发布表单将在后续提交中接入，当前为页面占位。
        </p>
      </header>
      <div className="min-h-[240px] rounded-lg border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">发布表单占位。</p>
      </div>
    </section>
  )
}
