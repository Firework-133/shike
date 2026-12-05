const REPO_URL = "https://github.com/Firework-133/shike"

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-6">
        <div className="space-y-1">
          <p>示例数据均为虚构，仅用于功能演示。</p>
          <p className="text-xs">
            © {currentYear} 拾刻 SHIKE · 校园活动聚合与时间轴
          </p>
        </div>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-ink-teal transition-colors duration-150 hover:text-foreground"
        >
          GitHub · Firework-133/shike
        </a>
      </div>
    </footer>
  )
}
