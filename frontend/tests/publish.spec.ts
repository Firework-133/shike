import { expect, test } from "@playwright/test"

import { deleteEventViaApi, loginViaApi, signIn } from "./utils/auth"

function pad(value: number) {
  return String(value).padStart(2, "0")
}

test("发布活动：校验时间关系后创建并跳转详情", async ({ page, request }) => {
  const token = await loginViaApi(request)
  await signIn(page, token)

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const day =
    tomorrow.getFullYear() +
    "-" +
    pad(tomorrow.getMonth() + 1) +
    "-" +
    pad(tomorrow.getDate())
  const title = `端到端测试｜发布 ${Date.now()}`
  let createdEventId: string | undefined

  try {
    await page.goto("/publish")
    await expect(page.getByRole("heading", { name: "发布活动" })).toBeVisible()

    await page.getByLabel("活动标题").fill(title)
    await page
      .getByLabel("活动描述")
      .fill("由端到端测试自动创建的活动，用来验证发布流程。")
    await page.getByLabel("发布者名称").fill("端到端测试")

    // 先填一组自相矛盾的时间：结束早于开始、截止晚于结束
    await page.getByLabel("开始时间").fill(`${day}T19:00`)
    await page.getByLabel("结束时间").fill(`${day}T17:00`)
    await page.getByRole("button", { name: "发布活动" }).click()
    await expect(page.getByText("结束时间需晚于开始时间")).toBeVisible()
    await expect(page).toHaveURL(/\/publish$/)

    // 改正后应能创建成功并跳到详情页
    await page.getByLabel("结束时间").fill(`${day}T21:00`)
    await page.getByLabel("报名截止").fill(`${day}T18:00`)
    await page.getByRole("button", { name: "发布活动" }).click()

    await expect(page.getByText("发布成功")).toBeVisible()
    await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/)
    createdEventId = page.url().split("/").pop()
    await expect(page.getByRole("heading", { name: title })).toBeVisible()
    await expect(page.getByText("端到端测试", { exact: true })).toBeVisible()
  } finally {
    if (createdEventId) {
      await deleteEventViaApi(request, token, createdEventId)
    }
  }
})
