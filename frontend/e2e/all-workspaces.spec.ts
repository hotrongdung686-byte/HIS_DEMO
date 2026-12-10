import { test, expect } from "@playwright/test";
import { workspaces, screenLabels } from "../src/workspaces";
test.use({ baseURL: "http://localhost:5173", channel: "chrome" });
for (const [role, workspace] of Object.entries(workspaces))
  test("Tất cả màn hình: " + role, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/" + role);
    await page
      .getByRole("button", { name: "Vào không gian làm việc →" })
      .click();
    await expect(page.locator(".hospital")).toContainText(workspace.title);
    for (const key of workspace.menus) {
      const menu = page
        .getByRole("menuitem")
        .filter({
          hasText:
            screenLabels[key] ||
            {
              overview: "Tổng quan",
              clinical: "Khám & bệnh án",
              ancillary: "Cận lâm sàng",
              inpatient: "Nội trú & giường",
              reception: "Tiếp nhận & hàng đợi",
              appointments: "Lịch hẹn",
              cashier: "Thu ngân & BHYT",
              stock: "Kho & lĩnh bù",
              pharmacy: "Dược & cấp phát",
              support: "Máu, dinh dưỡng & trả thuốc",
              reports: "Báo cáo",
              audit: "Nhật ký & tích hợp",
              guide: "Quy trình & hướng dẫn",
            }[key] ||
            key,
        });
      await menu.click();
      await expect(page.locator(".main-content")).toBeVisible();
      await expect(page.locator(".ant-alert-error")).toHaveCount(0);
    }
    expect(errors).toEqual([]);
    await page.getByRole("menuitem").filter({ hasText: "Tổng quan" }).click();
    await page.screenshot({
      path: "test-results/role-" + role + ".png",
      fullPage: true,
    });
  });
