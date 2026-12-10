import { test, expect } from "@playwright/test";
test.use({ baseURL: "http://localhost:5173", channel: "chrome" });
for (const [path, title, visible, hidden] of [
  ["doctor", "Không gian bác sĩ", "Khám & bệnh án", "Thu ngân & BHYT"],
  ["cashier", "Không gian thu ngân", "Thu ngân & BHYT", "Khám & bệnh án"],
])
  test("Không gian " + path, async ({ page }) => {
    await page.goto("/" + path);
    await page
      .getByRole("button", { name: "Vào không gian làm việc →" })
      .click();
    await expect(
      page.getByRole("heading", {
        name:
          title === "Không gian bác sĩ" ? "Khám & bệnh án" : "Thu ngân & BHYT",
      }),
    ).toBeVisible();
    await expect(page.getByRole("menuitem", { name: visible })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: hidden })).toHaveCount(0);
    await page.getByRole("menuitem", { name: visible }).click();
    await expect(page.locator(".topbar")).toContainText(visible);
    await page.screenshot({
      path: "test-results/" + path + ".png",
      fullPage: true,
    });
  });
test("Người bệnh chỉ nhận hồ sơ riêng và đặt lịch", async ({
  page,
  request,
}) => {
  const headers = {
    Authorization:
      "Basic " + Buffer.from("patient:Demo@123").toString("base64"),
  };
  expect(
    (
      await request.get("http://localhost:8090/api/state", { headers })
    ).status(),
  ).toBe(403);
  const own = await (
    await request.get("http://localhost:8090/api/portal/me", { headers })
  ).json();
  const other = await (
    await request.get("http://localhost:8090/api/portal/me", {
      headers: {
        Authorization:
          "Basic " + Buffer.from("patient2:Demo@123").toString("base64"),
      },
    })
  ).json();
  expect(own.patient.id).not.toBe(other.patient.id);
  expect(
    own.encounters.every((e: any) => e.patientId === own.patient.id),
  ).toBeTruthy();
  for (const a of own.appointments.filter(
    (a: any) =>
      a.reason === "Thực hành cổng người bệnh" && a.status === "BOOKED",
  ))
    await request.post(
      `http://localhost:8090/api/portal/appointments/${a.id}/cancel`,
      { headers },
    );
  await page.goto("/client");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  await expect(
    page.getByRole("heading", { name: "Xin chào, " + own.patient.name }),
  ).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Thu ngân & BHYT" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Đặt lịch khám", exact: true })
    .click();
  await page.getByRole("dialog").getByLabel("Phòng khám").click();
  await page.getByText("Nội tổng hợp", { exact: true }).last().click();
  await page.getByLabel("Thời gian", { exact: true }).fill("2030-06-01T09:00");
  await page.getByLabel("Lý do khám").fill("Thực hành cổng người bệnh");
  await page.getByRole("button", { name: "Xác nhận đặt lịch" }).click();
  await expect(page.getByText("Đặt lịch thành công")).toBeVisible();
  await page.screenshot({ path: "test-results/client.png", fullPage: true });
});
