import { expect, test } from "@playwright/test"

test("活动列表支持搜索、筛选与 URL 同步", async ({ page }) => {
  await page.goto("/events")

  await expect(page.getByRole("heading", { name: "全部活动" })).toBeVisible()
  const countLine = page.getByText(/^共 \d+ 个活动$/)
  await expect(countLine).toBeVisible()
  await expect(countLine).not.toHaveText("共 0 个活动")

  // 搜索关键词写进 URL，并真的收窄结果
  const search = page.getByPlaceholder("搜索标题、地点或发布者")
  await search.fill("纳新")
  await expect(page).toHaveURL(/[?&]q=/)
  await expect(
    page.getByRole("link", { name: /桑梓实验室 2026 纳新/ }),
  ).toBeVisible()
  await expect(page.getByRole("link", { name: /迎新晚会/ })).toHaveCount(0)

  // 刷新后筛选条件仍在（URL 是唯一来源）
  await page.reload()
  await expect(page.getByPlaceholder("搜索标题、地点或发布者")).toHaveValue(
    "纳新",
  )
  await expect(
    page.getByRole("link", { name: /桑梓实验室 2026 纳新/ }),
  ).toBeVisible()

  // 按类型筛选：结果为空时有明确空态
  await page.getByRole("combobox", { name: "按活动类型筛选" }).click()
  await page.getByRole("option", { name: "讲座" }).click()
  await expect(page).toHaveURL(/[?&]type=lecture/)
  await expect(page.getByText("共 0 个活动")).toBeVisible()
  await expect(page.getByText("没有找到符合条件的活动")).toBeVisible()

  // 清除筛选后回到完整列表
  await page.getByRole("button", { name: "清除筛选" }).first().click()
  await expect(page).toHaveURL(/\/events$/)
  await expect(page.getByPlaceholder("搜索标题、地点或发布者")).toHaveValue("")
})
