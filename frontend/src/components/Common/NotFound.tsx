import { Link } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"

const NotFound = () => {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 p-6"
      data-testid="not-found"
    >
      <p className="font-mono text-5xl font-semibold tabular-nums text-ink-teal">
        404
      </p>
      <p className="text-lg font-medium">页面不存在</p>
      <p className="max-w-sm text-center text-muted-foreground">
        你访问的页面可能已被删除，或者链接有误。
      </p>
      <Button asChild className="mt-2">
        <Link to="/">回到时间轴</Link>
      </Button>
    </div>
  )
}

export default NotFound
