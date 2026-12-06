import { createFileRoute, Link } from "@tanstack/react-router"

import { PublishForm } from "@/components/Events/PublishForm"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout/publish")({
  component: PublishPage,
  head: () => ({
    meta: [
      { title: "发布活动 · 拾刻" },
      {
        name: "description",
        content:
          "登录后把校园活动发布到拾刻时间轴，可随时编辑或删除自己的活动。",
      },
    ],
  }),
})

function PublishPage() {
  const { isAuthenticated, isBootstrapping } = useAuth()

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
            登录后发布，可随时编辑或删除自己的活动。
          </p>
        </div>
      </header>

      {isBootstrapping ? (
        <PublishGateSkeleton />
      ) : isAuthenticated ? (
        <PublishForm />
      ) : (
        <LoginPrompt />
      )}
    </section>
  )
}

// 登录状态确认前只占位，避免先闪一下「请登录」再跳成表单。
function PublishGateSkeleton() {
  return (
    <div
      className="space-y-4 rounded-lg border border-border bg-card p-6"
      aria-busy="true"
    >
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

function LoginPrompt() {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <p className="text-lg font-semibold text-ink">登录后才能发布活动</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
        发布的活动会记在账号名下，之后可以回来修改或删除。
      </p>
      <Button
        asChild
        className="mt-5 bg-ink-teal text-white hover:bg-ink-teal/90"
      >
        <Link to="/login" search={{ redirect: "/publish" }}>
          去登录
        </Link>
      </Button>
    </div>
  )
}
