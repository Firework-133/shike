import { expect, test } from "@playwright/test"

test("首页可访问并显示时间轴标题", async ({ page }) => {
  const response = await page.goto("/")

  expect(response?.ok()).toBeTruthy()
  await expect(
    page.getByRole("heading", { name: "这周，校园里有什么事？" }),
  ).toBeVisible()
  await expect(page).toHaveTitle(/拾刻/)
})
