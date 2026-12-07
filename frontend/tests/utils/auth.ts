import type { APIRequestContext, Page } from "@playwright/test"

export const API_BASE_URL = "http://localhost:8000/api/v1"
const testEnv = globalThis.process?.env ?? {}
export const ADMIN_EMAIL = testEnv.ADMIN_EMAIL ?? "admin@example.com"
export const ADMIN_PASSWORD = testEnv.ADMIN_PASSWORD ?? "changethis"
export const ACCESS_TOKEN_STORAGE_KEY = "shike_access_token"

export type EventPayload = {
  title: string
  description: string
  event_type: string
  publisher_type: string
  publisher_name: string
  starts_at: string
  ends_at: string
  registration_deadline: string
  location?: string
  link?: string
}

export type CreatedEvent = {
  id: string
  title: string
}

// 走真实登录接口拿 token：UI 登录只在账号用例里保留一条，其余用例靠 API 登录更稳。
export async function loginViaApi(
  request: APIRequestContext,
  email: string = ADMIN_EMAIL,
  password: string = ADMIN_PASSWORD,
): Promise<string> {
  const response = await request.post(`${API_BASE_URL}/login/access-token`, {
    form: { username: email, password },
  })
  if (!response.ok()) {
    throw new Error(
      "登录接口应返回 200，实际 " +
        response.status() +
        "：" +
        (await response.text()),
    )
  }
  const body = (await response.json()) as { access_token?: string }
  if (!body.access_token) {
    throw new Error("登录接口没有返回 access_token")
  }
  return body.access_token
}

// 必须在 page.goto 之前调用：AuthProvider 只在首屏挂载时读取一次 localStorage。
export async function signIn(page: Page, token: string): Promise<void> {
  await page.addInitScript(
    ({ key, value }: { key: string; value: string }) => {
      window.localStorage.setItem(key, value)
    },
    { key: ACCESS_TOKEN_STORAGE_KEY, value: token },
  )
}

// 统一造「明天晚上」的活动：开始晚于现在，截止早于结束，满足后端全部时间校验。
export function buildEventTimes() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000)
  start.setHours(19, 0, 0, 0)
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)
  const deadline = new Date(start.getTime() - 60 * 60 * 1000)
  return {
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    deadline: deadline.toISOString(),
  }
}

export async function createEventViaApi(
  request: APIRequestContext,
  token: string,
  overrides: Partial<EventPayload> & { title: string },
): Promise<CreatedEvent> {
  const times = buildEventTimes()
  const response = await request.post(`${API_BASE_URL}/events/`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      description: "由端到端测试自动创建，用于验证账号相关流程。",
      event_type: "lecture",
      publisher_type: "organization",
      publisher_name: "端到端测试",
      starts_at: times.startsAt,
      ends_at: times.endsAt,
      registration_deadline: times.deadline,
      ...overrides,
    },
  })
  if (response.status() !== 201) {
    throw new Error(
      "创建活动应返回 201，实际 " +
        response.status() +
        "：" +
        (await response.text()),
    )
  }
  return (await response.json()) as CreatedEvent
}

export async function deleteEventViaApi(
  request: APIRequestContext,
  token: string,
  eventId: string,
): Promise<void> {
  const response = await request.delete(`${API_BASE_URL}/events/${eventId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (response.status() !== 204) {
    throw new Error(
      "删除活动应返回 204，实际 " +
        response.status() +
        "：" +
        (await response.text()),
    )
  }
}

// 匿名用例只需要一个能打开的公开活动，复用示例数据，不为只读断言造数据。
export async function fetchPublicEvent(
  request: APIRequestContext,
): Promise<{ id: string; title: string }> {
  const response = await request.get(`${API_BASE_URL}/events/?limit=1`)
  if (!response.ok()) {
    throw new Error(
      "读取公开活动应返回 200，实际 " +
        response.status() +
        "：" +
        (await response.text()),
    )
  }
  const body = (await response.json()) as {
    data?: Array<{ id: string; title: string }>
  }
  const event = body.data?.[0]
  if (!event) {
    throw new Error("活动列表为空，无法验证匿名评论区")
  }
  return event
}
