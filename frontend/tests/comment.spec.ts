import { expect, test } from "@playwright/test"

import {
  createEventViaApi,
  deleteEventViaApi,
  loginViaApi,
  signIn,
} from "./utils/auth"

const COMMENT_CONTENT = "端到端测试写入的评论：场地改到教学楼 A301。"

test("活动详情可以发表评论，刷新后仍在", async ({ page, request }) => {
  const token = await loginViaApi(request)
  await signIn(page, token)

  const event = await createEventViaApi(request, token, {
    title: `端到端测试｜评论 ${Date.now()}`,
  })

  try {
    await page.goto(`/events/${event.id}`)
    await expect(page.getByRole("heading", { name: event.title })).toBeVisible()
    await expect(page.getByText("还没有评论，来留第一条。")).toBeVisible()

    await page.getByLabel("评论内容").fill(COMMENT_CONTENT)
    await expect(page.getByRole("button", { name: "发表评论" })).toBeEnabled()
    await page.getByRole("button", { name: "发表评论" }).click()

    await expect(page.getByText("评论已发布")).toBeVisible()
    const commentSection = page.locator(
      'section[aria-labelledby="comments-heading"]',
    )
    const commentItem = commentSection
      .locator("li")
      .filter({ hasText: COMMENT_CONTENT })
    await expect(commentItem).toBeVisible()
    await expect(commentItem.getByText("admin", { exact: true })).toBeVisible()

    // 刷新后评论来自后端，不是前端内存状态
    await page.reload()
    await expect(commentItem).toBeVisible()
    await expect(commentItem.getByText("admin", { exact: true })).toBeVisible()
  } finally {
    await deleteEventViaApi(request, token, event.id)
  }
})
