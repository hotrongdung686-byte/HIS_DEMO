import { test, expect } from "@playwright/test";
test.use({ baseURL: "http://localhost:5173", channel: "chrome" });
test("SSO Keycloak: đăng nhập PKCE và gọi API bằng JWT", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Đăng nhập tài khoản bệnh viện (SSO)" })
    .click();
  await page.locator("#username").fill("admin");
  await page.locator("#password").fill("Demo@123");
  await page.locator("#kc-login").click();
  await expect(
    page.getByRole("heading", { name: "Điều hành bệnh viện" }),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".topbar")).toContainText("admin");
  await page.getByRole("menuitem", { name: "Tiếp nhận & hàng đợi" }).click();
  await expect(
    page.getByRole("heading", { name: "Quầy tiếp đón 01" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Hồ sơ người bệnh" }).click();
  await expect(
    page.getByRole("button", { name: "+ Hồ sơ NB", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".ant-alert-error")).toHaveCount(0);
});
