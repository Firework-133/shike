import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/_layout/")({
  component: TimelinePage,
  head: () => ({
    meta: [{ title: "时间轴 · 拾刻" }],
  }),
})

function TimelinePage() {
  return (
    <section className="space-y-8">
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
      <div className="min-h-[320px] rounded-lg border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">
          月视图时间轴将在后续提交中接入。
        </p>
      </div>
    </section>
  )
}
