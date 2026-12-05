// 活动类型 / 发布者身份 / 面向对象的中文 label 与视觉配色，
// 以及由时间派生的状态（不落库，PLAN §4.4、§4.9、P1 状态徽章）。
// 类型值必须与后端 EventType / PublisherType / AudienceScope 枚举保持一致。

export const EVENT_TYPE_OPTIONS = [
  { value: "lecture", label: "讲座" },
  { value: "contest", label: "竞赛" },
  { value: "club", label: "社团" },
  { value: "volunteer", label: "志愿" },
  { value: "sports", label: "文体" },
  { value: "other", label: "其他" },
] as const

export type EventTypeValue = (typeof EVENT_TYPE_OPTIONS)[number]["value"]

export const PUBLISHER_TYPE_OPTIONS = [
  { value: "college", label: "学院" },
  { value: "organization", label: "学生组织" },
  { value: "individual", label: "个人" },
] as const

export type PublisherTypeValue =
  (typeof PUBLISHER_TYPE_OPTIONS)[number]["value"]

export const AUDIENCE_SCOPE_OPTIONS = [
  { value: "all", label: "全校" },
  { value: "college", label: "本学院" },
  { value: "grade", label: "本年级" },
] as const

export type AudienceScopeValue =
  (typeof AUDIENCE_SCOPE_OPTIONS)[number]["value"]

type Meta = {
  label: string
  // 文字 + 颜色双重区分（F1 要求不只靠颜色）
  badge: string
  bar: string
  dot: string
}

export const EVENT_TYPE_META: Record<EventTypeValue, Meta> = {
  lecture: {
    label: "讲座",
    badge: "border-[#B9CFD1] bg-[#E8F0F0] text-[#2F5D62]",
    bar: "bg-[#2F5D62]",
    dot: "bg-[#2F5D62]",
  },
  contest: {
    label: "竞赛",
    badge: "border-[#E6BDB2] bg-[#F8E9E5] text-[#B03A25]",
    bar: "bg-[#C8462F]",
    dot: "bg-[#C8462F]",
  },
  club: {
    label: "社团",
    badge: "border-[#DDCFB4] bg-[#F4EDDF] text-[#7A6236]",
    bar: "bg-[#8A6D3B]",
    dot: "bg-[#8A6D3B]",
  },
  volunteer: {
    label: "志愿",
    badge: "border-[#BFD3C2] bg-[#E9F1EA] text-[#3F6B4A]",
    bar: "bg-[#3F6B4A]",
    dot: "bg-[#3F6B4A]",
  },
  sports: {
    label: "文体",
    badge: "border-[#C2CEDB] bg-[#E9EEF4] text-[#3C5A7A]",
    bar: "bg-[#3C5A7A]",
    dot: "bg-[#3C5A7A]",
  },
  other: {
    label: "其他",
    badge: "border-[#D8D4C9] bg-[#F0EEE8] text-[#6B6B6B]",
    bar: "bg-[#9A9488]",
    dot: "bg-[#9A9488]",
  },
}

export const PUBLISHER_TYPE_META: Record<PublisherTypeValue, Meta> = {
  college: {
    label: "学院",
    badge: "border-[#B9CFD1] bg-[#E8F0F0] text-[#2F5D62]",
    bar: "bg-[#2F5D62]",
    dot: "bg-[#2F5D62]",
  },
  organization: {
    label: "学生组织",
    badge: "border-[#DDCFB4] bg-[#F4EDDF] text-[#7A6236]",
    bar: "bg-[#8A6D3B]",
    dot: "bg-[#8A6D3B]",
  },
  individual: {
    label: "个人",
    badge: "border-[#D8D4C9] bg-[#F0EEE8] text-[#5C5A55]",
    bar: "bg-[#8C8880]",
    dot: "bg-[#8C8880]",
  },
}

export function eventTypeLabel(value: string): string {
  return EVENT_TYPE_META[value as EventTypeValue]?.label ?? "其他"
}

export function publisherTypeLabel(value: string): string {
  return PUBLISHER_TYPE_META[value as PublisherTypeValue]?.label ?? value
}

export function audienceScopeLabel(value: string): string {
  return AUDIENCE_SCOPE_OPTIONS.find((o) => o.value === value)?.label ?? value
}

export type EventStatus = "open" | "soon" | "closed" | "ongoing" | "ended"

type StatusEvent = {
  starts_at: string
  ends_at: string
  registration_deadline: string
}

export const STATUS_META: Record<
  EventStatus,
  { label: string; badge: string }
> = {
  open: {
    label: "报名中",
    badge: "border-[#B9CFD1] bg-[#E8F0F0] text-[#2F5D62]",
  },
  soon: {
    label: "即将截止",
    badge: "border-[#E6BDB2] bg-[#FBEEEB] text-[#B03A25]",
  },
  closed: {
    label: "报名已截止",
    badge: "border-[#D8D4C9] bg-[#F0EEE8] text-[#6B6B6B]",
  },
  ongoing: {
    label: "进行中",
    badge: "border-transparent bg-[#2F5D62] text-[#FAF9F6]",
  },
  ended: {
    label: "已结束",
    badge: "border-[#D8D4C9] bg-[#EDEBE4] text-[#8A8578]",
  },
}

const SOON_WINDOW_MS = 72 * 60 * 60 * 1000

/** 状态顺序与 PLAN §4.4 一致：结束 > 进行中 > 报名已截止 > 即将截止 > 报名中 */
export function deriveStatus(
  event: StatusEvent,
  now: Date = new Date(),
): EventStatus {
  const t = now.getTime()
  const starts = new Date(event.starts_at).getTime()
  const ends = new Date(event.ends_at).getTime()
  const deadline = new Date(event.registration_deadline).getTime()
  if (t > ends) return "ended"
  if (t >= starts) return "ongoing"
  if (t >= deadline) return "closed"
  if (deadline - t <= SOON_WINDOW_MS) return "soon"
  return "open"
}

export function statusMeta(event: StatusEvent, now: Date = new Date()) {
  return STATUS_META[deriveStatus(event, now)]
}
