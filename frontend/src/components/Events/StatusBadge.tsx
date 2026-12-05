import { deriveStatus, statusMeta } from "@/lib/eventMeta"
import { cn } from "@/lib/utils"

const sizes = {
  sm: "px-1.5 py-px text-[10px]",
  md: "px-2 py-0.5 text-xs",
}

/** 由时间派生的状态徽章（不落库）：文案 + 颜色双重区分 */
export function StatusBadge({
  event,
  size = "sm",
  now,
  className,
}: {
  event: { starts_at: string; ends_at: string; registration_deadline: string }
  size?: keyof typeof sizes
  now?: Date
  className?: string
}) {
  const meta = statusMeta(event, now)
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border font-medium",
        sizes[size],
        meta.badge,
        className,
      )}
      data-status={deriveStatus(event, now)}
    >
      {meta.label}
    </span>
  )
}
