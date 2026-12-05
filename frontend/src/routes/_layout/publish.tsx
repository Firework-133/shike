import { createFileRoute, Link } from "@tanstack/react-router"

import { PublishForm } from "@/components/Events/PublishForm"

export const Route = createFileRoute("/_layout/publish")({
  component: PublishPage,
  head: () => ({
    meta: [
      { title: "发布活动 · 拾刻" },
      {
        name: "description",
        content: "不需要注册账号，填好信息就能把校园活动发布到拾刻时间轴。",
      },
    ],
  }),
})

function PublishPage() {
  return (
    <section className="mx-auto w-full max-w-3xl space-y-8">
      <header className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center text-sm text-muted-foreground transition-colors duration-150 hover:text-ink-teal"
        >
          ← 返回时间轴
        </Link>
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
            发布
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
            发布活动
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            不需要注册账号，填好信息就能发布到时间轴。
          </p>
        </div>
      </header>
      <PublishForm />
    </section>
  )
}
