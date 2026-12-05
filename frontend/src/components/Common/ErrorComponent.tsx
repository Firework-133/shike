import { Link } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"

const ErrorComponent = () => {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 p-6"
      data-testid="error-component"
    >
      <p className="font-mono text-5xl font-semibold tabular-nums text-cinnabar">
        出错了
      </p>
      <p className="max-w-sm text-center text-muted-foreground">
        页面加载时出了点问题，请刷新或稍后再试。
      </p>
      <Button asChild className="mt-2">
        <Link to="/">回到时间轴</Link>
      </Button>
    </div>
  )
}

export default ErrorComponent
