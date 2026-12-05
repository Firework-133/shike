import { expect, test } from "@playwright/test"

const API = "http://localhost:8000/api/v1"

test("活动详情可以发表评论，刷新后仍在", async ({ page, request }) => {
  const title = `端到端测试｜评论 ${Date.now()}`
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000)
  const deadline = new Date(startsAt.getTime() - 60 * 60 * 1000)

  // 测试自建活动，不依赖固定种子数据，也不污染示例活动的评论
  const created = await request.post(`${API}/events/`, {
    data: {
      title,
      description: "由端到端测试自动创建，用来验证详情页评论功能。",
      event_type: "lecture",
      publisher_type: "organization",
      publisher_name: "端到端测试",
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      registration_deadline: deadline.toISOString(),
    },
  })
  expect(created.status()).toBe(201)
  const event = (await created.json()) as { id: string }

  await page.goto(`/events/${event.id}`)
  await expect(page.getByRole("heading", { name: title })).toBeVisible()
  await expect(page.getByText("还没有评论，来留第一条。")).toBeVisible()

  const nickname = `测试同学${Date.now() % 10000}`
  const content = "端到端测试写入的评论：场地改到教学楼 A301。"
  await page.getByLabel("昵称").fill(nickname)
  await page.getByLabel("评论内容").fill(content)
  await expect(page.getByRole("button", { name: "发表评论" })).toBeEnabled()
  await page.getByRole("button", { name: "发表评论" }).click()

  await expect(page.getByText("评论已发布")).toBeVisible()
  await expect(page.getByText(content)).toBeVisible()
  await expect(page.getByText(nickname, { exact: true })).toBeVisible()

  // 刷新后评论来自后端，不是前端内存状态
  await page.reload()
  await expect(page.getByText(content)).toBeVisible()
  await expect(page.getByText(nickname, { exact: true })).toBeVisible()
})
