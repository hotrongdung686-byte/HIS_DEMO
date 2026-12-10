import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 1440, height: 1000 },
});

test("Bác sĩ tìm người bệnh, mở bệnh án và trở lại đúng hàng đợi", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const headers = {
    Authorization: "Basic " + Buffer.from("doctor:Demo@123").toString("base64"),
  };
  const response = await request.get("http://localhost:8090/api/state", {
    headers,
  });
  expect(response.ok()).toBeTruthy();
  const data = await response.json();
  const visit = data.encounters.find((e: any) => !e.closed);
  expect(visit).toBeTruthy();
  await page.goto("/doctor");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  await expect(
    page.getByRole("heading", { name: "Khám & bệnh án", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Tìm trong hàng đợi" })
    .fill("NB" + visit.patientId);
  await page
    .locator(".queue-person")
    .filter({ hasText: visit.patientName })
    .first()
    .click();
  const preview = page.locator(".clinical-preview");
  await expect(preview).toContainText("Đợt khám #" + visit.id);
  await page.screenshot({
    path: "test-results/clinical-workspace.png",
    fullPage: true,
  });
  await preview.getByRole("button", { name: /Mở bệnh án/ }).click();
  const record = page.getByRole("dialog", { name: "Hồ sơ đợt khám" });
  await expect(record).toBeVisible();
  await expect(record.locator(".patient-banner")).toContainText(
    visit.patientName,
  );
  await record.getByRole("tab", { name: "Dịch vụ & kết quả" }).click();
  await expect(
    record.getByRole("button", { name: "Thêm chỉ định" }),
  ).toBeVisible();
  await expect(record.getByRole("tab", { name: /Viện phí/ })).toHaveCount(0);
  await page.screenshot({
    path: "test-results/clinical-patient-record.png",
    fullPage: true,
  });
  await record
    .getByRole("combobox", { name: "Chọn dịch vụ chỉ định" })
    .fill("máu");
  await expect(page.locator(".ant-select-dropdown:visible")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(record).toBeVisible();
  await record.getByRole("button", { name: "Trở về danh sách" }).click();
  await expect(record).toBeHidden();
  await expect(preview).toContainText("Đợt khám #" + visit.id);
  await page
    .getByRole("textbox", { name: "Tìm trong hàng đợi" })
    .fill("KhongCoHoSo_905xyz");
  await expect(page.getByText("Không có hồ sơ phù hợp")).toBeVisible();
  await page.getByRole("textbox", { name: "Tìm trong hàng đợi" }).fill("");
  await page
    .getByRole("combobox", { name: "Tìm chức năng hoặc người bệnh" })
    .fill("Khám & bệnh án");
  await page.getByText("Chức năng · Khám & bệnh án", { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Mở điều hướng" }).click();
  await expect(page.locator(".care-mobile-nav")).toContainText(
    "Không gian bác sĩ",
  );
  await page
    .locator(".care-mobile-nav")
    .getByRole("button", { name: "Đóng điều hướng", exact: true })
    .click();
  await expect(page.locator(".care-mobile-nav")).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/clinical-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
