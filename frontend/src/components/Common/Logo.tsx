import { Link } from "@tanstack/react-router"

import { cn } from "@/lib/utils"

interface LogoProps {
  className?: string
  asLink?: boolean
}

// 临时标识：横线是时间轴，两短刻度是「刻」，实心点是「拾」起的那一刻。正式 Logo 见 PLAN §6.5。
function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 24"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        d="M3 15h26"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M9 8v12M16 10.5v7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="25" cy="15" r="3.2" fill="currentColor" />
    </svg>
  )
}

export function Logo({ className, asLink = true }: LogoProps) {
  const content = (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <LogoMark className="h-5 w-7 self-center text-ink-teal" />
      <span className="flex items-baseline gap-1.5">
        <span className="text-lg font-semibold tracking-[0.18em] text-foreground">
          拾刻
        </span>
        <span className="text-[10px] font-medium tracking-[0.32em] text-ink-soft">
          SHIKE
        </span>
      </span>
    </span>
  )

  if (!asLink) {
    return content
  }

  return (
    <Link to="/" className="inline-flex items-center">
      {content}
    </Link>
  )
}
