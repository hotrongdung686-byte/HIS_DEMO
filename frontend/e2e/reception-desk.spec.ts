import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 1600, height: 1000 },
});
test("Quầy tiếp đón mới: đăng ký BHYT, chọn phòng, lưu hành chính và chặn đợt trùng", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(10000);
  const name = "UI QUẦY TIẾP ĐÓN " + Date.now();
  await page.goto("/reception");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  await expect(page.locator(".reference-columns")).toBeVisible();
  await page
    .getByRole("switch", { name: "Hiện đầy đủ trường tiếp đón" })
    .check();
  await page.screenshot({
    path: "test-results/reception-modern-empty.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByLabel("Họ và tên", { exact: false }).fill(name);
  await page
    .getByRole("textbox", { name: "Ngày sinh", exact: true })
    .fill("20");
  await expect(
    page.getByRole("textbox", { name: "Tháng sinh", exact: true }),
  ).toBeFocused();
  await page.keyboard.type("05");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toBeFocused();
  await page.keyboard.type("98");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("1998");
  await page.getByLabel("Số điện thoại", { exact: false }).fill("0900000000");
  await page
    .getByLabel("Mã số giấy tờ tùy thân", { exact: false })
    .fill("DEMO-ONLY");
  await page
    .getByLabel("Số nhà / Thôn / Xóm", { exact: false })
    .fill("Địa chỉ giả lập — TP.HCM");
  await page
    .getByLabel("Lý do đến khám", { exact: false })
    .fill("Khám mô phỏng theo sơ đồ tiếp đón");
  await expect(page.getByLabel("Mã thẻ BHYT", { exact: false })).toBeEnabled();
  await page
    .getByLabel("Mã thẻ BHYT", { exact: false })
    .fill("HT3790000000001");
  await expect(page.locator(".intake-benefit strong")).toHaveText("95%");
  await page.getByLabel("Có giá trị đến", { exact: false }).fill("31/12/2030");
  await page.getByLabel("Có giá trị đến", { exact: false }).press("Enter");
  await page.getByRole("button", { name: "Tra cứu BHYT" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Chưa xác minh với BHXH",
  );
  await expect(
    page
      .getByRole("dialog")
      .getByRole("link", { name: "Mở tra cứu chính thức của BHXH" }),
  ).toHaveAttribute(
    "href",
    "https://baohiemxahoi.gov.vn/tracuu/pages/tra-cuu-thoi-han-su-dung-thebhyt.aspx",
  );
  await expect(page.getByRole("dialog")).toContainText("HT3790000000001");
  await page.getByRole("button", { name: "Đóng tra cứu", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator(".desk-insurance-feedback")).toBeVisible();
  await page.getByLabel("Ưu tiên", { exact: true }).check();
  await page
    .locator(".ant-select")
    .filter({ has: page.getByLabel("Phòng khám tiếp nhận") })
    .click();
  await page
    .locator(".ant-select-item-option")
    .filter({ hasText: "P.03 · Khám nhi" })
    .click();
  await page.getByLabel("Nhiệt độ (°C)").fill("36.7");
  await page.getByLabel("SpO₂ (%)").fill("98");
  await page.screenshot({
    path: "test-results/reception-modern-filled.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: /Lưu thông tin/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Số tiếp nhận #");
  await expect(page.getByRole("dialog")).toContainText(name);
  await expect(page.getByRole("dialog")).toContainText("Nhi");
  const headers = {
    Authorization: "Basic " + Buffer.from("admin:Demo@123").toString("base64"),
  };
  const state = await (
    await request.get("http://localhost:8090/api/state", { headers })
  ).json();
  const patient = state.patients.find((p: any) => p.name === name);
  expect(patient.birthDate).toBe("1998-05-20");
  expect(patient.address).toBe("Địa chỉ giả lập — TP.HCM");
  expect(patient.nationalId).toBe("DEMO-ONLY");
  const visit = state.encounters.find((v: any) => v.patientId === patient.id);
  expect(visit.room).toBe("Nhi");
  expect(visit.priority).toBe(true);
  expect(visit.payer).toBe("BHYT");
  expect(visit.insurancePercent).toBe(95);
  expect(visit.reason).toContain("sơ đồ tiếp đón");
  expect(visit.vitals).toContain("Nhiệt độ: 36.7 °C");
  expect(visit.vitals).toContain("SpO₂: 98 %");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Tiếp nhận người tiếp theo", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  const lookup = page.getByRole("combobox", {
    name: "Tra cứu hồ sơ người bệnh",
  });
  await lookup.fill("NB" + String(patient.id).padStart(5, "0"));
  await expect(
    page.locator(".desk-search-option").filter({ hasText: name }),
  ).toBeVisible();
  await lookup.press("ArrowDown");
  await lookup.press("Enter");
  await expect(page.getByLabel("Họ và tên", { exact: false })).toHaveValue(
    name,
  );

  await page
    .getByLabel("Lý do đến khám", { exact: false })
    .fill("Thử tiếp nhận trùng");
  await page.getByRole("button", { name: /Lưu thông tin/ }).click();
  await expect(
    page.getByText(
      "Người bệnh đang có đợt khám chưa kết thúc. Mở hồ sơ trong danh sách để tiếp tục.",
    ),
  ).toBeVisible();
  const next = await (
    await request.get("http://localhost:8090/api/state", { headers })
  ).json();
  expect(
    next.encounters.filter((v: any) => v.patientId === patient.id),
  ).toHaveLength(1);
});
