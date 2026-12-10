import { test, expect } from "@playwright/test";
test("API E2E: tiếp nhận, khám, tạm ứng, thanh toán, kết quả, kết thúc", async ({
  playwright,
}) => {
  const client = await playwright.request.newContext({
    baseURL: "http://localhost:8090",
    extraHTTPHeaders: {
      Authorization:
        "Basic " + Buffer.from("admin:Demo@123").toString("base64"),
    },
  });
  const p = await client.post("/api/patients", {
    data: {
      name: "E2E DEMO " + Date.now(),
      birthYear: 1990,
      sex: "Nam",
      phone: "",
      allergy: "Giả lập",
    },
  });
  expect(p.ok()).toBeTruthy();
  const pid = (await p.json()).id;
  const e = await client.post("/api/encounters", {
    data: {
      patientId: pid,
      payer: "SELF",
      insurancePercent: 0,
      room: "Nội tổng hợp",
      priority: false,
    },
  });
  expect(e.ok()).toBeTruthy();
  const id = (await e.json()).id;
  const lab = await client.post(`/api/encounters/${id}/orders`, {
    data: { code: "CBC" },
  });
  expect(lab.ok()).toBeTruthy();
  const oid = (await lab.json()).id;
  expect(
    (
      await client.post(`/api/encounters/${id}/deposits`, {
        data: { amount: 500000, method: "CASH" },
      })
    ).ok(),
  ).toBeTruthy();
  const paid = await client.post(`/api/encounters/${id}/payments`, {
    data: {
      discountPercent: 0,
      sponsor: 0,
      otherSupport: 0,
      source: "",
      method: "CASH",
    },
  });
  expect(paid.ok()).toBeTruthy();
  expect((await paid.json()).depositRefund).toBe(350000);
  expect(
    (
      await client.post(`/api/encounters/${id}/payments`, {
        data: {
          discountPercent: 0,
          sponsor: 0,
          otherSupport: 0,
          source: "",
          method: "CASH",
        },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await client.put(`/api/encounters/${id}/exam`, {
        data: {
          diagnosis: "Chẩn đoán mô phỏng",
          clinicalNote: "E2E",
          vitals: "Demo",
          disposition: "COMPLETE",
          followup: "",
        },
      })
    ).ok(),
  ).toBeTruthy();
  for (const resultText of ["", "", "Kết quả giả lập"])
    expect(
      (
        await client.post(`/api/orders/${oid}/advance`, {
          data: { resultText },
        })
      ).ok(),
    ).toBeTruthy();
  expect(
    (
      await client.post(`/api/encounters/${id}/close`, {
        data: { outcome: "Hoàn tất E2E" },
      })
    ).ok(),
  ).toBeTruthy();
  await client.dispose();
});
test("API RBAC: tiếp đón không thu tiền", async ({ request }) => {
  const r = await request.post("/api/encounters/1/deposits", {
    headers: {
      Authorization:
        "Basic " + Buffer.from("reception:Demo@123").toString("base64"),
    },
    data: { amount: 100000, method: "CASH" },
  });
  expect(r.status()).toBe(403);
});
