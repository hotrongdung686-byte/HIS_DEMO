import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost:5173", channel: "chrome" });

test("Sáu ô người bệnh mở đúng chức năng trên máy tính và điện thoại", async ({
  page,
}) => {
  await page.goto("/client");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  const dashboard = page.getByRole("region", {
    name: "Chức năng dành cho người bệnh",
  });
  await expect(dashboard.getByRole("button")).toHaveCount(6);
  await page.screenshot({
    path: "test-results/patient-dashboard-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const [tile, title] of [
    ["Lịch hẹn của tôi", "Lịch hẹn của tôi"],
    ["Kết quả khám", "Lịch sử khám"],
    ["Đơn thuốc của tôi", "Đơn thuốc của tôi"],
    ["Chi phí & chứng từ", "Chi phí & chứng từ của tôi"],
    ["Hồ sơ cá nhân", "Thông tin cá nhân"],
  ]) {
    await dashboard.getByRole("button", { name: tile, exact: true }).click();
    await expect(
      page.locator(".ant-card-head-title").filter({ hasText: title }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Trang chủ", exact: true }).click();
  }
  await dashboard
    .getByRole("button", { name: "Đặt lịch khám", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Đặt lịch khám" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dashboard.getByRole("button")).toHaveCount(6);
  await expect(
    dashboard.getByRole("button", { name: "Hồ sơ cá nhân", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/patient-dashboard-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});
