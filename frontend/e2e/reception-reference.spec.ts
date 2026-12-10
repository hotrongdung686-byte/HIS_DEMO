import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 2554, height: 1380 },
  actionTimeout: 12000,
});
const headers = {
  Authorization: "Basic " + Buffer.from("admin:Demo@123").toString("base64"),
};
test("Reference intake form persists full details and beneficiary operations", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/reception");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  await expect(page.locator(".reference-columns")).toBeVisible();
  await page
    .getByRole("switch", { name: "Hiện đầy đủ trường tiếp đón" })
    .check();
  await expect(page.locator(".care-sidebar")).toBeVisible();
  await page.screenshot({
    path: "artifacts/reception-reference-empty.png",
    fullPage: false,
    animations: "disabled",
  });
  const name = "TEST FORM ĐẦY ĐỦ " + Date.now();
  await page.getByLabel("Họ và tên", { exact: false }).fill(name);
  await page
    .getByRole("textbox", { name: "Ngày sinh", exact: true })
    .fill("20");
  await page.keyboard.type("05");
  await page.keyboard.type("98");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("1998");
  await page.getByLabel("Lý do đến khám").fill("Kiểm thử phiếu đầy đủ");
  await page
    .getByLabel("Phường/Xã, Tỉnh/TP", { exact: true })
    .fill("Phường thử nghiệm");
  await page.getByLabel("Số giấy chuyển", { exact: true }).fill("GCV-TEST-13");
  await page.getByLabel("Mã thẻ BHYT / mã số BHXH").fill("HT3790000000001");
  await page.getByLabel("Có giá trị đến").fill("31/12/2030");
  await page.getByLabel("Có giá trị đến").press("Enter");
  await expect(page.locator(".reference-benefit strong")).toHaveText("95%");
  await page.getByLabel("Giữ thẻ BHYT", { exact: true }).check();
  await page
    .getByLabel("Họ tên người bảo lãnh", { exact: true })
    .fill("Nguyễn Người Liên Hệ");
  await page
    .getByLabel("SĐT người bảo lãnh", { exact: true })
    .fill("0900000123");
  await page.getByLabel("Công ty bảo hiểm bảo lãnh").fill("Công ty thử nghiệm");
  await page.getByLabel("Nhiệt độ (°C)").fill("36.8");
  await page.getByLabel("SpO₂ (%)").fill("98");
  await page.getByRole("button", { name: "Thêm mới", exact: true }).click();
  let modal = page.getByRole("dialog", { name: "Thêm người thụ hưởng" });
  await modal.getByLabel("Họ tên người thụ hưởng").fill("Nguyễn Thụ Hưởng");
  await modal.getByLabel("Mối quan hệ", { exact: true }).fill("Con");
  await page
    .locator(".ant-select-item-option")
    .filter({ hasText: /^Con$/ })
    .click();
  await modal.getByLabel("Số điện thoại", { exact: true }).fill("0900000999");
  await modal.getByRole("button", { name: "Lưu người thụ hưởng" }).click();
  await expect(modal).toBeHidden();
  await expect(page.locator(".reference-beneficiaries")).toContainText(
    "Nguyễn Thụ Hưởng",
  );
  await page.getByRole("button", { name: "Sửa người thụ hưởng 1" }).click();
  modal = page.getByRole("dialog", { name: "Sửa người thụ hưởng" });
  await modal
    .getByLabel("Họ tên người thụ hưởng")
    .fill("Nguyễn Thụ Hưởng Đã Sửa");
  await modal.getByRole("button", { name: "Lưu người thụ hưởng" }).click();
  await expect(modal).toBeHidden();
  await page.getByRole("button", { name: "Đóng quầy", exact: true }).click();
  await page
    .getByRole("button", { name: "Lưu thông tin [F4]", exact: false })
    .click();
  await expect(
    page.getByText("Quầy trên máy này đang đóng. Mở quầy trước khi tiếp nhận."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mở quầy", exact: true }).click();
  await page
    .getByRole("button", { name: "Lưu thông tin [F4]", exact: false })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Số tiếp nhận #");
  const state = await (
    await request.get("http://localhost:8090/api/state", { headers })
  ).json();
  const patient = state.patients.find((p: any) => p.name === name);
  expect(patient.birthDate).toBe("1998-05-20");
  const visit = state.encounters.find((e: any) => e.patientId === patient.id);
  const details = JSON.parse(visit.intakeDetails);
  expect(visit.insurancePercent).toBe(95);
  expect(visit.cardHeld).toBe(true);
  expect(visit.vitals).toContain("36.8");
  expect(details.localAddress).toBe("Phường thử nghiệm");
  expect(details.referralNumber).toBe("GCV-TEST-13");
  expect(details.guardianPhone).toBe("0900000123");
  expect(details.beneficiaries).toHaveLength(1);
  expect(details.beneficiaries[0].name).toBe("Nguyễn Thụ Hưởng Đã Sửa");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Tiếp nhận người tiếp theo", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Tìm trong danh sách tiếp nhận" })
    .fill(name);
  await page
    .getByRole("button", { name: "Phiếu tiếp nhận", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("GCV-TEST-13");
  await expect(page.getByRole("dialog")).toContainText(
    "Nguyễn Thụ Hưởng Đã Sửa",
  );
  await page.getByRole("button", { name: "Đóng phiếu" }).click();
  await page
    .getByRole("textbox", { name: "STT tiếp đón" })
    .fill(String(visit.id));
  await page.getByRole("button", { name: /NB tiếp theo/ }).click();
  await expect(page.locator(".reference-called")).toContainText(name);
  const called = await (
    await request.get("http://localhost:8090/api/state", { headers })
  ).json();
  expect(called.encounters.find((e: any) => e.id === visit.id).status).toBe(
    "CALLED",
  );
  await page
    .getByRole("button", { name: "Quét mã định danh", exact: true })
    .click();
  const scanner = page.getByRole("dialog", { name: "Quét mã định danh" });
  await scanner
    .getByRole("textbox", { name: "Nội dung mã QR" })
    .fill("012345678901||TEST QR CCCD|02052005|Nam|Địa chỉ kiểm thử|01012020");
  await scanner.getByRole("button", { name: "Đọc mã" }).click();
  await expect(page.getByLabel("Họ và tên", { exact: false })).toHaveValue(
    "TEST QR CCCD",
  );
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("2005");
  await page.getByRole("button", { name: "Bật giao diện tối" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "artifacts/reception-reference-dark.png",
    fullPage: false,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/reception-system-mobile-filled.png",
    fullPage: true,
    animations: "disabled",
  });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    )
    .toBeTruthy();
  expect(errors).toEqual([]);
});
