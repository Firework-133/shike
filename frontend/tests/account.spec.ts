import { expect, test } from "@playwright/test"

import {
  ACCESS_TOKEN_STORAGE_KEY,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  deleteEventViaApi,
  fetchPublicEvent,
  loginViaApi,
  signIn,
} from "./utils/auth"

test.describe("账号核心链路", () => {
  test.describe.configure({ timeout: 60_000 })

  test("未登录：发布页和活动评论区引导去登录", async ({ page, request }) => {
    await page.goto("/publish")
    await expect(page.getByRole("heading", { name: "发布活动" })).toBeVisible()
    await expect(page.getByText("登录后才能发布活动")).toBeVisible()
    await expect(page.getByRole("link", { name: "去登录" })).toBeVisible()
    await expect(page.getByLabel("活动标题")).toHaveCount(0)

    const event = await fetchPublicEvent(request)
    await page.goto(`/events/${event.id}`)
    await expect(page.getByRole("heading", { name: event.title })).toBeVisible()
    await expect(page.getByText("登录后可以发表评论")).toBeVisible()
    await expect(page.getByRole("link", { name: "去登录" })).toBeVisible()
    await expect(page.getByLabel("评论内容")).toHaveCount(0)
  })

  test("真实登录：登录后刷新保持登录，退出后恢复匿名", async ({ page }) => {
    await page.goto("/login")
    await expect(page.getByRole("heading", { name: "登录拾刻" })).toBeVisible()

    await page.getByLabel("邮箱").fill(ADMIN_EMAIL)
    await page.getByLabel("密码").fill(ADMIN_PASSWORD)
    await page.getByRole("button", { name: "登录" }).click()

    const accountMenu = page.getByRole("button", { name: "账号菜单：admin" })
    await expect(accountMenu).toBeVisible()
    await expect(page.getByRole("link", { name: "登录" })).toHaveCount(0)

    // 刷新后 token 仍从 localStorage 恢复，页头保持登录态
    await page.reload()
    await expect(accountMenu).toBeVisible()

    await accountMenu.click()
    await page.getByRole("menuitem", { name: "退出登录" }).click()
    await expect(page.getByText("已退出登录")).toBeVisible()
    await expect(page.getByRole("link", { name: "登录" })).toBeVisible()
    await expect(accountMenu).toHaveCount(0)
    expect(
      await page.evaluate(
        (key) => window.localStorage.getItem(key),
        ACCESS_TOKEN_STORAGE_KEY,
      ),
    ).toBeNull()
  })

  test("已登录：发布 → 编辑 → 我的发布 → 删除", async ({ page, request }) => {
    const token = await loginViaApi(request)
    await signIn(page, token)

    const stamp = Date.now()
    const title = `端到端测试｜账号链路 ${stamp}`
    const editedTitle = `${title}（已编辑）`
    let createdEventId: string | undefined
    let deleted = false

    try {
      // 发布：只填必填字段，时间用表单默认的「明天 19:00 - 21:00」
      await page.goto("/publish")
      await expect(
        page.getByRole("heading", { name: "发布活动" }),
      ).toBeVisible()
      await page.getByLabel("活动标题").fill(title)
      await page
        .getByLabel("活动描述")
        .fill("由端到端测试创建的账号链路验证活动。")
      await page.getByLabel("发布者名称").fill("端到端测试")
      await page.getByRole("button", { name: "发布活动" }).click()

      await expect(page.getByText("发布成功")).toBeVisible()
      await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/)
      createdEventId = page.url().split("/").pop()
      await expect(page.getByRole("heading", { name: title })).toBeVisible()
      await expect(page.getByRole("link", { name: "编辑" })).toBeVisible()
      await expect(page.getByRole("button", { name: "删除" })).toBeVisible()

      // 编辑：改标题后保存，详情页标题应更新
      await page.getByRole("link", { name: "编辑" }).click()
      await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}\/edit$/)
      await expect(
        page.getByRole("heading", { name: "编辑活动" }),
      ).toBeVisible()
      await page.getByLabel("活动标题").fill(editedTitle)
      await page.getByRole("button", { name: "保存修改" }).click()

      await expect(page.getByText("修改已保存")).toBeVisible()
      await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/)
      await expect(
        page.getByRole("heading", { name: editedTitle }),
      ).toBeVisible()

      // 我的发布能看到；从卡片删除并在确认框里二次确认
      await page.goto("/my-events")
      await expect(
        page.getByRole("heading", { name: "我的发布" }),
      ).toBeVisible()
      await expect(
        page.getByRole("heading", { name: editedTitle }),
      ).toBeVisible()

      const card = page
        .locator("div.self-start")
        .filter({ has: page.getByRole("heading", { name: editedTitle }) })
      await card.getByRole("button", { name: "删除" }).click()

      const dialog = page.getByRole("dialog")
      await expect(dialog.getByText("删除这个活动？")).toBeVisible()
      await dialog.getByRole("button", { name: "删除" }).click()

      await expect(page.getByText("活动已删除")).toBeVisible()
      await expect(
        page.getByRole("heading", { name: editedTitle }),
      ).toHaveCount(0)
      await page.reload()
      await expect(
        page.getByRole("heading", { name: editedTitle }),
      ).toHaveCount(0)
      deleted = true
    } finally {
      if (!deleted && createdEventId) {
        await deleteEventViaApi(request, token, createdEventId).catch(
          () => undefined,
        )
      }
    }
  })
})
