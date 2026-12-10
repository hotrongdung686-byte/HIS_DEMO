import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 1440, height: 1000 },
});
const headers = {
  Authorization: "Basic " + Buffer.from("admin:Demo@123").toString("base64"),
};
async function login(page: any, path: string) {
  await page.goto(path);
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
}

test("Grafana queries live metrics and logout revokes the viewer session", async ({
  page,
}) => {
  test.setTimeout(90000);
  const queries: number[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/grafana/api/ds/query")) queries.push(r.status());
  });
  await login(page, "/admin");
  const frame = page.frameLocator('iframe[title^="Grafana"]');
  await expect(
    frame.getByText("Tiếp nhận hôm nay", { exact: true }),
  ).toBeVisible({ timeout: 45000 });
  await expect
    .poll(() => queries.filter((s) => s === 200).length, { timeout: 30000 })
    .toBeGreaterThan(0);
  await expect(frame.getByText("No data", { exact: true })).toHaveCount(0, {
    timeout: 20000,
  });
  await page.screenshot({
    path: "test-results/grafana-live.png",
    fullPage: true,
  });
  const allowed = await page.request.get(
    "/grafana/api/dashboards/uid/his-operations",
  );
  expect(allowed.status()).toBe(200);
  await page.getByRole("button", { name: "Thoát", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Đăng nhập HIS" }),
  ).toBeVisible();
  expect((await page.request.get("/grafana/api/search")).status()).toBe(401);
});

test("Patient assistant uses own data and navigates to own bills", async ({
  page,
}) => {
  await login(page, "/client");
  await page.getByRole("button", { name: "Trợ lý HIS", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Trợ lý HIS", exact: true });
  await drawer
    .getByRole("button", { name: "Chi phí của tôi", exact: true })
    .click();
  await expect(drawer.getByRole("log")).toContainText(
    "Chi phí thuộc hồ sơ của bạn",
  );
  await expect(drawer.getByText("Tra cứu HIS", { exact: true })).toBeVisible();
  await page.screenshot({
    path: "test-results/patient-assistant.png",
    fullPage: true,
  });
  await drawer.getByRole("button", { name: "Xem chứng từ của tôi" }).click();
  await expect(drawer).toBeHidden();
  await expect(page.locator(".portal-content")).toContainText(
    "Chi phí & chứng từ",
  );
});

test("Cashier collects cash and creates a signed sandbox payment without marking it paid", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  async function fresh(label: string) {
    const p = await request.post("http://localhost:8090/api/patients", {
      headers,
      data: {
        name: `TEST ${label} ${Date.now()}`,
        birthYear: 1990,
        sex: "Nam",
      },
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
        reason: "Kiểm thử thanh toán sandbox",
      },
    });
    expect(r.ok()).toBeTruthy();
    return await r.json();
  }
  const cash = await fresh("CASH"),
    vnpay = await fresh("VNPAY");
  await login(page, "/cashier");
  async function open(id: number) {
    const selector = page.getByRole("combobox", {
      name: "Tìm người bệnh thu ngân",
    });
    await selector.fill(`HS${String(id).padStart(6, "0")}`);
    await page
      .locator(".ant-select-item-option")
      .filter({ hasText: `HS${String(id).padStart(6, "0")}` })
      .click();
  }
  await open(cash.id);
  const record = page.locator(".cashier-desk");
  await expect(record.getByRole("radio", { name: /MoMo/ })).toBeEnabled();
  await expect(record.getByRole("radio", { name: /VNPay/ })).toBeEnabled();
  await record.getByLabel("Tiền khách đưa (đ)").fill("200000");
  await record
    .getByRole("button", { name: "Xác nhận thanh toán tiền mặt" })
    .click();
  await page.getByRole("button", { name: "Đã đối chiếu · Lập phiếu" }).click();
  await expect(record).toContainText("Không có dịch vụ chờ thu");
  const state = await (
    await request.get("http://localhost:8090/api/state", { headers })
  ).json();
  expect(
    state.receipts.some(
      (r: any) =>
        r.encounterId === cash.id && r.method === "CASH" && r.amount === 100000,
    ),
  ).toBeTruthy();
  await open(vnpay.id);
  await record
    .locator(".ant-radio-button-wrapper")
    .filter({ hasText: "VNPay" })
    .click();
  await record.getByRole("button", { name: "Tạo thanh toán VNPay" }).click();
  await expect(
    record.getByRole("link", { name: "Mở trang thanh toán" }),
  ).toHaveAttribute("href", /^https:\/\/sandbox\.vnpayment\.vn\//);
  await expect(
    record.getByRole("button", { name: "Tạo thanh toán VNPay" }),
  ).toBeDisabled();
  await page.screenshot({
    path: "test-results/cashier-online-payment.png",
    fullPage: true,
  });
  const pending = await (
    await request.get(
      `http://localhost:8090/api/encounters/${vnpay.id}/online-payments`,
      { headers },
    )
  ).json();
  expect(pending[0].status).toBe("PENDING");
  expect(pending[0].receiptId).toBeNull();
  const duplicate = await request.post(
    `http://localhost:8090/api/encounters/${vnpay.id}/payments`,
    {
      headers,
      data: {
        method: "CASH",
        discountPercent: 0,
        sponsor: 0,
        otherSupport: 0,
        source: "",
      },
    },
  );
  expect(duplicate.status()).toBe(400);
});
