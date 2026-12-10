import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5173",
  channel: "chrome",
  viewport: { width: 1600, height: 1000 },
});
async function login(page: any, path: string) {
  await page.goto(path);
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
}
test("Reception: immediate full year, editable BHYT and persistent dark theme", async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page, "/reception");
  await page
    .getByRole("textbox", { name: "Ngày sinh", exact: true })
    .fill("29");
  await page.keyboard.type("02");
  await page.keyboard.type("00");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("2000");
  await page.getByRole("textbox", { name: "Năm sinh", exact: true }).fill("05");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("2005");
  await page
    .getByRole("textbox", { name: "Ngày sinh", exact: true })
    .fill("20");
  await page.getByLabel("Chỉ biết năm sinh").check();
  await page.getByRole("textbox", { name: "Năm sinh", exact: true }).fill("05");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("2005");
  await page.getByLabel("4 số", { exact: true }).check();
  await page
    .getByRole("textbox", { name: "Năm sinh", exact: true })
    .fill("1920");
  await expect(
    page.getByRole("textbox", { name: "Năm sinh", exact: true }),
  ).toHaveValue("1920");
  const card = page.getByLabel("Mã thẻ BHYT / mã số BHXH");
  await expect(card).toBeEnabled();
  await card.fill("DN4790000000001");
  await expect(page.locator(".intake-benefit strong")).toHaveText("80%");
  await card.fill("1234567890");
  await expect(page.locator(".intake-benefit strong")).toHaveText("—");
  await page.getByLabel("Mã quyền lợi in riêng trên thẻ").click();
  await page.getByText("Mã 3 · 95%", { exact: true }).click();
  await expect(page.locator(".intake-benefit strong")).toHaveText("95%");
  await card.fill("123");
  await expect(page.locator(".intake-benefit strong")).toHaveText("—");
  await card.fill("HT3790000000001");
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: "artifacts/reception-light.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Bật giao diện tối" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: "artifacts/reception-dark.png",
    fullPage: true,
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Vào không gian làm việc →" }).click();
  await expect(page.locator(".reference-columns")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("textbox", { name: "Ngày sinh", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "artifacts/reception-mobile-dark.png",
    fullPage: true,
  });
});
test("Patient and clinical workspaces use the selected dark palette", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => localStorage.setItem("his-theme", "dark"));
  for (const role of ["client", "doctor", "cashier", "admin"]) {
    await login(page, "/" + role);
    await expect(
      page.getByRole("button", { name: "Bật giao diện sáng" }),
    ).toBeVisible();
    if (role === "client") {
      await expect(page.locator(".patient-welcome")).toBeVisible();
      await page
        .getByRole("button", { name: "Trợ lý HIS", exact: true })
        .click();
      await expect(page.locator(".assistant-scope")).toContainText("Gemini");
      await page.screenshot({
        path: "artifacts/patient-chat-dark.png",
        fullPage: true,
      });
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Đóng", exact: true })
        .click();
      await page.setViewportSize({ width: 390, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
      await page.screenshot({
        path: "artifacts/patient-mobile-dark.png",
        fullPage: true,
      });
      await page.setViewportSize({ width: 1600, height: 1000 });
    } else {
      await expect(page.locator(".hospital")).toBeVisible();
      if (role === "doctor")
        await expect(page.locator(".clinical-preview")).toBeVisible();
      if (role === "admin" || role === "cashier") {
        await page
          .getByRole("menuitem")
          .filter({ hasText: "Tổng quan" })
          .click();
        await expect(page.locator('iframe[title^="Grafana"]')).toHaveAttribute(
          "src",
          /theme=dark/,
        );
        const frame = page.frameLocator('iframe[title^="Grafana"]');
        await expect(
          frame.getByText("Tiếp nhận hôm nay", { exact: true }),
        ).toBeVisible({ timeout: 45000 });
        await expect(frame.getByText("No data", { exact: true })).toHaveCount(
          0,
          { timeout: 20000 },
        );
      }
      await page.screenshot({
        path: `artifacts/${role}-dark.png`,
        fullPage: true,
      });
    }
  }
});
test("Gemini live chat remembers previous turn and keeps HIS lookups separate", async ({
  page,
}) => {
  test.setTimeout(150000);
  await login(page, "/client");
  await page.getByRole("button", { name: "Trợ lý HIS", exact: true }).click();
  await expect(page.locator(".assistant-scope")).toContainText(
    "Gemini · trò chuyện có ngữ cảnh",
  );
  const input = page.getByRole("textbox", { name: "Câu hỏi cho trợ lý HIS" });
  await input.fill(
    "Tôi đang đặt tên một dự án học tập là Sen Biếc. Hãy nhắc lại tên này trong một câu ngắn.",
  );
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(
    page.locator(".assistant-message.assistant").first(),
  ).toContainText("Sen Biếc", { timeout: 45000 });
  await expect(page.getByRole("button", { name: "Dừng trả lời" })).toBeHidden({
    timeout: 45000,
  });
  await input.fill("Tên dự án tôi vừa nói là gì? Chỉ trả lời tên.");
  const req = page.waitForRequest(
    (r) => r.url().endsWith("/assistant/guide/stream") && r.method() === "POST",
  );
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  const sent = (await req).postDataJSON();
  expect(sent.history).toHaveLength(2);
  expect(sent.history[1].role).toBe("assistant");
  await expect(
    page.locator(".assistant-message.assistant").nth(1),
  ).toContainText("Sen Biếc", { timeout: 45000 });
  await page.getByRole("button", { name: "Mở rộng hội thoại" }).click();
  await page.screenshot({
    path: "artifacts/gemini-conversation.png",
    fullPage: true,
  });
  await page.getByText("Tra cứu HIS", { exact: true }).click();
  await expect(page.locator(".assistant-message")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Chi phí của tôi", exact: true })
    .click();
  await expect(page.getByRole("log")).toContainText(
    "Chi phí thuộc hồ sơ của bạn",
  );
  await page.getByText("Hỏi Gemini", { exact: true }).click();
  await expect(page.locator(".assistant-message")).toHaveCount(4);
  await page.getByRole("button", { name: "Xóa hội thoại" }).click();
  await expect(page.locator(".assistant-message")).toHaveCount(0);
});
