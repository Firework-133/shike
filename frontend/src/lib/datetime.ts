// 所有「按天」的取整与分组固定在 Asia/Shanghai：数据库存 UTC，
// 直接取 UTC 日号会让 00:30 开始的活动掉到前一天（PLAN §4.7 / D5）。
const TZ = "Asia/Shanghai"
const DAY_MS = 24 * 60 * 60 * 1000

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

const weekdayFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: TZ,
  weekday: "short",
})

export function toDate(value: string | Date): Date {
  return typeof value === "string" ? new Date(value) : value
}

/** 沪时区下的日键：2026-12-08 */
export function dayKey(value: string | Date): string {
  return dayKeyFormatter.format(toDate(value))
}

/** 沪时区下的月键：2026-12 */
export function monthKeyOf(value: string | Date): string {
  return dayKey(value).slice(0, 7)
}

export function todayKey(now: Date = new Date()): string {
  return dayKey(now)
}

export function currentMonthKey(now: Date = new Date()): string {
  return monthKeyOf(now)
}

export function parseMonth(month: string): { year: number; month: number } {
  const [year, m] = month.split("-").map(Number)
  return { year, month: m }
}

export function monthLength(month: string): number {
  const { year, month: m } = parseMonth(month)
  // 下个月的第 0 天就是本月最后一天
  return new Date(Date.UTC(year, m, 0)).getUTCDate()
}

/** 月视图右栏的日号；提前算好，避免每行重复 */
export function monthDays(
  month: string,
): { day: number; weekday: number; isWeekend: boolean }[] {
  const { year, month: m } = parseMonth(month)
  const total = monthLength(month)
  return Array.from({ length: total }, (_, i) => {
    const day = i + 1
    // 用沪时区中午构造，避开跨时区取日号的边界
    const weekday = new Date(Date.UTC(year, m - 1, day, 4)).getUTCDay()
    return { day, weekday, isWeekend: weekday === 0 || weekday === 6 }
  })
}

export function weekdayLabel(weekday: number): string {
  const names = ["日", "一", "二", "三", "四", "五", "六"]
  return `周${names[weekday]}`
}

export function monthTitle(month: string): string {
  const { year, month: m } = parseMonth(month)
  return `${year} 年 ${m} 月`
}

export function shiftMonth(month: string, delta: number): string {
  const { year, month: m } = parseMonth(month)
  const base = new Date(Date.UTC(year, m - 1 + delta, 1))
  const y = base.getUTCFullYear()
  const mm = String(base.getUTCMonth() + 1).padStart(2, "0")
  return `${y}-${mm}`
}

/** 月边界用固定 +08:00 写进 ISO，接口按带时区的 datetime 解析 */
export function monthBounds(month: string): { from: string; to: string } {
  return {
    from: `${month}-01T00:00:00+08:00`,
    to: `${shiftMonth(month, 1)}-01T00:00:00+08:00`,
  }
}

export function formatMonthDay(day: number): string {
  return `${day} 日`
}

/** 12/8 */
export function formatDateShort(value: string | Date): string {
  const key = dayKey(value)
  const [, m, d] = key.split("-")
  return `${Number(m)}/${Number(d)}`
}

/** 19:00 */
export function formatTime(value: string | Date): string {
  return timeFormatter.format(toDate(value))
}

/** 12/8 19:00 */
export function formatDateTime(value: string | Date): string {
  return `${formatDateShort(value)} ${formatTime(value)}`
}

/** 12/8 19:00–21:00；跨日则 12/8–12/9 */
export function formatEventRange(
  start: string | Date,
  end: string | Date,
): string {
  const startKey = dayKey(start)
  const endKey = dayKey(end)
  if (startKey === endKey) {
    return `${formatDateShort(start)} ${formatTime(start)}–${formatTime(end)}`
  }
  return `${formatDateShort(start)}–${formatDateShort(end)}`
}

export function weekdayOf(value: string | Date): string {
  return weekdayFormatter.format(toDate(value))
}

/** 3 天后截止 / 明天截止 / 今天截止 / 报名已截止 */
export function relativeDeadline(
  value: string | Date,
  now: Date = new Date(),
): string {
  const diff = toDate(value).getTime() - now.getTime()
  if (diff <= 0) return "报名已截止"
  const days = Math.ceil(diff / DAY_MS)
  if (days <= 0) return "今天截止"
  if (days === 1) return "明天截止"
  return `${days} 天后截止`
}

/** 用于「昨天结束」这类辅助文案 */
export function relativeDay(
  value: string | Date,
  now: Date = new Date(),
): string {
  const diffDays = Math.round(
    (new Date(dayKey(now)).getTime() - new Date(dayKey(value)).getTime()) /
      DAY_MS,
  )
  if (diffDays === 0) return "今天"
  if (diffDays === 1) return "昨天"
  if (diffDays === -1) return "明天"
  return diffDays > 0 ? `${diffDays} 天前` : `${-diffDays} 天后`
}

export type MonthSpan = {
  startCol: number
  endCol: number
  clippedStart: boolean
  clippedEnd: boolean
}

/**
 * 把活动区间裁剪到当月网格列。
 * 返回 null 表示与本月无交集（正常情况下接口已过滤，这里只做防御）。
 */
export function monthSpan(
  startsAt: string | Date,
  endsAt: string | Date,
  month: string,
  days: number = monthLength(month),
): MonthSpan | null {
  const startKey = dayKey(startsAt)
  const endKey = dayKey(endsAt)
  const firstKey = `${month}-01`
  const lastKey = `${month}-${String(days).padStart(2, "0")}`
  if (endKey < firstKey || startKey > lastKey) return null

  const clippedStart = startKey < firstKey
  const clippedEnd = endKey > lastKey
  const startCol = clippedStart ? 1 : Number(startKey.slice(8))
  const endCol = clippedEnd ? days : Number(endKey.slice(8))
  return {
    startCol,
    endCol: Math.max(startCol, endCol),
    clippedStart,
    clippedEnd,
  }
}

/** 截止标记所在列；不在本月返回 null（左栏改用文字说明） */
export function deadlineCol(
  deadline: string | Date,
  month: string,
  days: number = monthLength(month),
): number | null {
  const key = dayKey(deadline)
  if (!key.startsWith(month)) return null
  const col = Number(key.slice(8))
  return col >= 1 && col <= days ? col : null
}

/** datetime-local 输入框需要本地时间字符串（无时区） */
export function toDatetimeLocal(value: string | Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(toDate(value))
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00"
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`
}

/** 把 datetime-local 的值当沪时区解析成带偏移的 ISO，避免浏览器按本地时区误读 */
export function fromDatetimeLocal(value: string): string {
  return `${value}:00+08:00`
}

/** 加 n 小时，用于表单默认值 */
export function addHours(value: Date, hours: number): Date {
  return new Date(value.getTime() + hours * 60 * 60 * 1000)
}
