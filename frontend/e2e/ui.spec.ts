import { test, expect } from "@playwright/test";
test.use({ baseURL: "http://localhost:5173", channel: "chrome" });
test("UI: đăng nhập, các phân hệ và hồ sơ người bệnh", async ({ page }) => {
  page.on("pageerror", (e) => console.log("PAGE ERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE: " + m.text());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Đăng nhập HIS" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/login-redesigned.png", fullPage: true });
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  await expect(
    page.getByRole("heading", { name: "Điều hành bệnh viện" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/his-overview.png",
    fullPage: true,
  });
  for (const label of [
    "Tiếp nhận & hàng đợi",
    "Lịch hẹn",
    "Khám & bệnh án",
    "Cận lâm sàng",
    "Nội trú & giường",
    "Thu ngân & BHYT",
    "Dược & cấp phát",
    "Kho & lĩnh bù",
    "Báo cáo",
    "Nhật ký & tích hợp",
    "Quy trình & hướng dẫn",
  ]) {
    await page.getByRole("menuitem", { name: label }).click();
    await expect(page.locator(".topbar")).toContainText(label);
    await expect(page.locator("body")).not.toContainText(
      "Cannot read properties",
    );
  }
  await page.getByRole("menuitem", { name: "Tiếp nhận & hàng đợi" }).click();
  await page.getByRole("tab", { name: "Hồ sơ người bệnh" }).click();
  await page.getByRole("button", { name: "+ Hồ sơ NB", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Tạo hồ sơ người bệnh");
  await page.getByRole("dialog").locator(".ant-modal-close").click();
});
