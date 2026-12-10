import { test, expect, type Page } from "@playwright/test";

test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 1600, height: 1000 },
});
// Every API request is intercepted. These fixtures never reach the user's database.
async function setup(page: Page, role: string) {
  const patient = (id: number, name: string) => ({
    id,
    name,
    birthYear: 1990,
    birthDate: "1990-05-02",
    sex: "Nam",
    allergy: "Chưa ghi nhận",
  });
  const visit = (id: number, patientName: string, extra = {}) => ({
    id,
    patientId: id,
    patientName,
    payer: "SELF",
    insurancePercent: 0,
    cardHeld: false,
    priority: false,
    status: "WAITING",
    room: "Nội tổng hợp",
    createdAt: "2026-11-15T08:00:00+07:00",
    depositBalance: 0,
    closed: false,
    vitals: "HA 120/80",
    reason: "Tái khám",
    ...extra,
  });
  const order = (id: number, extra = {}) => ({
    id,
    encounterId: id,
    name: "Khám nội tổng hợp",
    kind: "EXAM",
    price: 100000,
    insuranceAmount: 0,
    status: "ORDERED",
    receiptId: null,
    ...extra,
  });
  const state: any = {
    patients: [
      patient(1, "Nguyễn An"),
      patient(2, "Trần Bình"),
      patient(3, "Lê Chi"),
    ],
    encounters: [
      visit(1, "Nguyễn An"),
      visit(2, "Trần Bình", { priority: true }),
      visit(3, "Lê Chi"),
    ],
    orders: [
      order(1, { receiptId: 1 }),
      order(2),
      order(3, { status: "CANCELLED" }),
    ],
    appointments: [],
    receipts: [],
    prescriptions: [],
    refunds: [],
    stock: [],
    transfers: [],
    audit: [],
    events: [],
  };
  const writes: { path: string; body: any }[] = [],
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname.replace(/^\/api/, "");
    const body = request.postDataJSON();
    if (path === "/events/stream")
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: ": mock\n\n",
      });
    if (request.method() === "GET")
      return route.fulfill({
        json:
          path === "/me"
            ? { username: role, roles: ["ROLE_" + role.toUpperCase()] }
            : path === "/state"
              ? state
              : [],
      });
    writes.push({ path, body });
    if (path === "/patients") {
      const p = { ...body, id: 99 };
      state.patients.push(p);
      return route.fulfill({ json: p });
    }
    if (path === "/encounters") {
      const v = {
        ...visit(
          99,
          state.patients.find((p: any) => p.id === body.patientId).name,
        ),
        ...body,
      };
      state.encounters.push(v);
      return route.fulfill({ json: v });
    }
    const call = path.match(/^\/encounters\/(\d+)\/call$/),
      exam = path.match(/^\/encounters\/(\d+)\/exam$/),
      orders = path.match(/^\/encounters\/(\d+)\/orders$/);
    if (call) {
      state.encounters.find((e: any) => e.id === +call[1]).status = "CALLED";
      return route.fulfill({ status: 204 });
    }
    if (exam) {
      const e = state.encounters.find((e: any) => e.id === +exam[1]);
      Object.assign(e, body, { status: "EXAMINED" });
      return route.fulfill({ json: e });
    }
    if (orders) {
      const o = order(101, {
        encounterId: +orders[1],
        name: "Công thức máu",
        kind: "LAB",
      });
      state.orders.push(o);
      return route.fulfill({ json: o });
    }
    const sample = path.match(/^\/orders\/(\d+)\/advance$/);
    if (sample) {
      const order = state.orders.find((o: any) => o.id === +sample[1]);
      if (
        order?.kind === "LAB" &&
        order.receiptId &&
        order.status === "ORDERED"
      ) {
        order.status = "SAMPLED";
        return route.fulfill({ status: 204 });
      }
    }
    return route.fulfill({
      status: 409,
      json: { message: "Unexpected write blocked by test" },
    });
  });
  await page.goto("/" + role);
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  return { state, writes, errors };
}

test("samples unlock only when the lab service has a receipt", async ({
  page,
}) => {
  const { state, writes, errors } = await setup(page, "technician");
  const order = {
    id: 91,
    encounterId: 1,
    kind: "LAB",
    name: "Công thức máu",
    status: "ORDERED",
    price: 50000,
    insuranceAmount: 0,
    receiptId: null as number | null,
  };
  state.orders.push(order);
  await page.getByRole("menuitem", { name: /Tiếp nhận & lấy mẫu/ }).click();
  const row = page.getByRole("row").filter({ hasText: "Công thức máu" });
  await expect(row).toContainText("Chờ thu ngân quyết toán dịch vụ này");
  await expect(
    row.getByRole("button", { name: "Lấy mẫu", exact: true }),
  ).toBeDisabled();
  // The visit already has a receipt for the exam. Only settling the lab line unlocks it.
  order.receiptId = 20;
  await page.getByRole("button", { name: "Làm mới dữ liệu" }).click();
  await expect(row).toContainText("Đã quyết toán · Phiếu #20");
  await row.getByRole("button", { name: "Lấy mẫu", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: /Lấy mẫu · Nguyễn An · Đợt #1 · Công thức máu/,
  });
  await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(row).toContainText("Đã lấy mẫu");
  expect(writes.map((write) => write.path)).toEqual(["/orders/91/advance"]);
  expect(errors).toEqual([]);
});

test("quick reception preserves advanced values, expands BHYT, and saves with two-digit birth year", async ({
  page,
}) => {
  const { writes, errors } = await setup(page, "reception");
  await expect(page.locator(".intake-quick")).toBeVisible();
  await expect(page.locator("#intake-extra")).toBeHidden();
  await page
    .getByRole("switch", { name: "Hiện đầy đủ trường tiếp đón" })
    .click();
  await page
    .getByLabel("Họ tên người bảo lãnh", { exact: true })
    .fill("Người liên hệ");
  await page
    .getByRole("switch", { name: "Hiện đầy đủ trường tiếp đón" })
    .click();
  await page
    .getByLabel("Họ và tên", { exact: true })
    .fill("Chỉ trong trình duyệt");
  await page
    .getByRole("textbox", { name: "Ngày sinh", exact: true })
    .fill("02");
  await page
    .getByRole("textbox", { name: "Tháng sinh", exact: true })
    .fill("05");
  await page.getByRole("textbox", { name: "Năm sinh", exact: true }).fill("05");
  await page
    .getByLabel("Lý do đến khám", { exact: true })
    .fill("Khám theo lịch");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("2005");
  await page.getByLabel("Đối tượng [F10]", { exact: true }).focus();
  await page.getByLabel("Đối tượng [F10]", { exact: true }).press("ArrowDown");
  await page.getByText("Bảo hiểm y tế", { exact: true }).click();
  await expect(page.locator("#intake-insurance")).toBeVisible();
  await page
    .getByLabel("Mã thẻ BHYT / mã số BHXH", { exact: true })
    .fill("DN4010123456789");
  await page.getByLabel("Có giá trị đến", { exact: true }).fill("31/12/2030");
  await page.getByLabel("Có giá trị đến", { exact: true }).press("Enter");
  await expect(page.locator(".reference-benefit")).toContainText("80%");
  await page.getByLabel("Lý do đến khám", { exact: true }).focus();
  await page.screenshot({ path: "artifacts/quick-intake.png", fullPage: true });
  await page.getByRole("button", { name: /Lưu thông tin/ }).click();
  await expect(page.locator(".quick-ticket")).toContainText(
    "Chỉ trong trình duyệt",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes.find((w) => w.path === "/patients")?.body).toMatchObject({
    birthYear: 2005,
    birthDate: "2005-05-02",
    guardian: "Người liên hệ",
  });
  expect(writes.filter((w) => w.path === "/encounters")).toHaveLength(1);
  await expect(page.getByLabel("Họ và tên", { exact: true })).toHaveValue("");
  expect(errors).toEqual([]);
});

test("doctor calls and opens, retains unsaved notes across tabs, saves inline and adds orders", async ({
  page,
}) => {
  const { writes, errors } = await setup(page, "doctor");
  await page.getByRole("button", { name: "Gọi & mở bệnh án" }).click();
  const drawer = page.getByRole("dialog", { name: "Hồ sơ đợt khám" });
  await expect(drawer).toBeVisible();
  expect(writes.filter((w) => w.path.endsWith("/call"))).toHaveLength(1);
  await drawer
    .getByLabel("Nội dung khám / tiền sử", { exact: true })
    .fill("Nội dung chưa lưu");
  await drawer.getByRole("button", { name: "Chỉ định / xem kết quả" }).click();
  await drawer
    .getByRole("tab", { name: "Bệnh án & xử trí", exact: true })
    .click();
  await expect(
    drawer.getByLabel("Nội dung khám / tiền sử", { exact: true }),
  ).toHaveValue("Nội dung chưa lưu");
  await drawer.getByRole("button", { name: "Trở về danh sách" }).click();
  await expect(page.locator(".ant-modal-confirm-title")).toHaveText(
    "Bệnh án có nội dung chưa lưu",
  );
  await page
    .getByRole("button", { name: "Tiếp tục nhập", exact: true })
    .click();
  await expect(page.locator(".ant-modal-confirm")).toBeHidden();
  await drawer
    .getByLabel("Chẩn đoán / ICD nhập tay", { exact: true })
    .fill("Ghi nhận kiểm thử");
  await drawer.locator(".quick-exam .ant-select-selector").click();
  await page.getByText("Hoàn thành khám", { exact: true }).click();
  await drawer.getByRole("button", { name: "Lưu bệnh án & kết luận" }).click();
  await expect(
    drawer.getByText("Có nội dung chưa lưu", { exact: true }),
  ).toHaveCount(0);
  expect(writes.find((w) => w.path.endsWith("/exam"))?.body).toMatchObject({
    clinicalNote: "Nội dung chưa lưu",
    vitals: "HA 120/80",
    disposition: "COMPLETE",
  });
  await page.screenshot({ path: "artifacts/quick-exam.png", fullPage: false });
  await drawer.getByRole("button", { name: "Chỉ định / xem kết quả" }).click();
  await drawer
    .getByRole("combobox", { name: "Chọn dịch vụ chỉ định" })
    .fill("cong thuc mau");
  await page.getByText("Công thức máu · 50.000 ₫", { exact: true }).click();
  await drawer
    .getByRole("button", { name: "Thêm chỉ định", exact: true })
    .click();
  await expect
    .poll(() => writes.filter((w) => w.path.endsWith("/orders")).length)
    .toBe(1);
  await drawer
    .getByRole("combobox", { name: "Chọn dịch vụ chỉ định" })
    .fill("cong thuc mau");
  await page.getByText("Công thức máu · 50.000 ₫", { exact: true }).click();
  await drawer
    .getByRole("button", { name: "Thêm chỉ định", exact: true })
    .click();
  await expect(page.locator(".ant-modal-confirm-title")).toHaveText(
    "Dịch vụ đã có trong đợt khám",
  );
  await page.getByRole("button", { name: "Kiểm tra lại", exact: true }).click();
  expect(writes.filter((w) => w.path.endsWith("/orders"))).toHaveLength(1);
  await page.screenshot({
    path: "artifacts/quick-clinical.png",
    fullPage: false,
  });
  expect(errors).toEqual([]);
});

test("quick reception supports dark and narrow screens; full form remains available", async ({
  page,
}) => {
  const { errors } = await setup(page, "reception");
  await page.getByRole("button", { name: "Bật giao diện tối" }).click();
  await page.screenshot({
    path: "artifacts/quick-intake-dark.png",
    fullPage: false,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(
      async () =>
        (
          await page
            .getByLabel("Phòng khám tiếp nhận", { exact: true })
            .boundingBox()
        )?.width || 0,
    )
    .toBeGreaterThan(150);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page
    .getByRole("switch", { name: "Hiện đầy đủ trường tiếp đón" })
    .click();
  await expect(page.locator("#intake-extra")).toBeVisible();
  await page
    .getByLabel("Nghề nghiệp", { exact: true })
    .fill("Thông tin bổ sung");
  await page
    .getByRole("switch", { name: "Hiện đầy đủ trường tiếp đón" })
    .click();
  await page.screenshot({
    path: "artifacts/quick-intake-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("cashier next skips paid and cancelled visits without charging automatically", async ({
  page,
}) => {
  const { state, writes, errors } = await setup(page, "cashier");
  await expect(page.locator(".cashier-identity")).toContainText("Trần Bình");
  await expect(
    page.getByRole("button", { name: /Người còn khoản thu \(1\)/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Người còn khoản thu/ }).click();
  await expect(page.locator(".cashier-identity")).toContainText("Trần Bình");
  state.orders[0].receiptId = null;
  state.orders[1].receiptId = 22;
  await page.getByRole("button", { name: "Làm mới thu ngân" }).click();
  await expect(page.locator(".cashier-identity")).toContainText("Trần Bình");
  await page.getByRole("button", { name: /Người còn khoản thu/ }).click();
  await expect(page.locator(".cashier-identity")).toContainText("Nguyễn An");
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
