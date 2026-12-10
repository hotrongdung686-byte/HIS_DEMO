import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 1600, height: 1000 },
});
const headers = {
  Authorization: "Basic " + Buffer.from("admin:Demo@123").toString("base64"),
};
test("Cashier desk deposits, refunds, adjustments, receipts and responsive themes", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const p = await request.post("http://localhost:8090/api/patients", {
    headers,
    data: { name: `TEST QUẦY THU ${Date.now()}`, birthYear: 1990, sex: "Nam" },
  });
  expect(p.ok()).toBeTruthy();
  const patient = await p.json();
  const r = await request.post("http://localhost:8090/api/encounters", {
    headers,
    data: {
      patientId: patient.id,
      payer: "SELF",
      insurancePercent: 0,
      room: "Nội tổng hợp",
      priority: false,
      reason: "Kiểm thử giao diện thu ngân",
    },
  });
  expect(r.ok()).toBeTruthy();
  const visit = await r.json();
  await page.goto("/cashier");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  const desk = page.locator(".cashier-desk");
  await expect(desk).toBeVisible();
  await page
    .getByRole("combobox", { name: "Tìm người bệnh thu ngân" })
    .fill(`HS${String(visit.id).padStart(6, "0")}`);
  await page
    .locator(".ant-select-item-option")
    .filter({ hasText: `HS${String(visit.id).padStart(6, "0")}` })
    .click();
  await desk.getByRole("tab", { name: "Phiếu tạm ứng", exact: true }).click();
  await desk.getByRole("button", { name: "Thu tạm ứng", exact: true }).click();
  let modal = page.getByRole("dialog", { name: "Thu tạm ứng", exact: true });
  await modal.getByLabel("Số tiền tạm ứng").fill("30000");
  await modal.getByRole("button", { name: "Xác nhận lập phiếu" }).click();
  await expect(modal).toBeHidden();
  await expect(desk.locator(".cashier-due")).toContainText("70.000");
  await desk.getByRole("tab", { name: "Phiếu hoàn tiền", exact: true }).click();
  await desk.getByRole("button", { name: "Hoàn số dư tạm ứng" }).click();
  modal = page.getByRole("dialog", { name: "Hoàn số dư tạm ứng", exact: true });
  await modal.getByLabel("Lý do hoàn").fill("Kiểm thử hoàn tạm ứng");
  await modal.getByRole("button", { name: "Xác nhận lập phiếu" }).click();
  await expect(modal).toBeHidden();
  await expect(desk.locator(".cashier-due")).toContainText("100.000");
  await desk.getByRole("tab", { name: "Dịch vụ (1)" }).click();
  await desk.getByLabel("Miễn giảm (%)").fill("10");
  await desk.getByLabel("Tài trợ (đ)").fill("5000");
  await desk.getByLabel("Tên nguồn tài trợ").fill("Quỹ kiểm thử");
  await expect(desk.locator(".cashier-due")).toContainText("85.000");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "artifacts/cashier-desk-light.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Bật giao diện tối" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: "artifacts/cashier-desk-dark.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    )
    .toBeTruthy();
  await page.screenshot({
    path: "artifacts/cashier-desk-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await desk.getByLabel("Tiền khách đưa (đ)").fill("100000");
  await desk
    .getByRole("button", { name: "Xác nhận thanh toán tiền mặt" })
    .click();
  await page.getByRole("button", { name: "Đã đối chiếu · Lập phiếu" }).click();
  await expect(desk).toContainText("Không có dịch vụ chờ thu");
  await expect(desk.locator(".cashier-due")).toContainText("0 ₫");
  const state = await (
    await request.get("http://localhost:8090/api/state", { headers })
  ).json();
  const receipts = state.receipts.filter(
    (receipt: any) => receipt.encounterId === visit.id,
  );
  expect(
    receipts.filter((receipt: any) => receipt.type === "PAYMENT"),
  ).toHaveLength(1);
  expect(
    receipts.find((receipt: any) => receipt.type === "PAYMENT").amount,
  ).toBe(85000);
  expect(
    receipts.some(
      (receipt: any) => receipt.type === "DEPOSIT" && receipt.amount === 30000,
    ),
  ).toBeTruthy();
  expect(
    receipts.some(
      (receipt: any) =>
        receipt.type === "DEPOSIT_REFUND" && receipt.amount === -30000,
    ),
  ).toBeTruthy();
  await desk.getByRole("button", { name: /Danh sách phiếu thu/ }).click();
  const drawer = page.getByRole("dialog", { name: "Danh sách phiếu thu" });
  await drawer
    .getByRole("textbox", { name: "Tìm phiếu thu" })
    .fill(patient.name);
  await expect(drawer.locator("tbody .ant-table-row")).toHaveCount(3);
  expect(errors).toEqual([]);
});
