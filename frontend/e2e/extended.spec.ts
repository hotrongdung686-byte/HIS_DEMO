import { test, expect, APIRequestContext } from "@playwright/test";
async function setup(playwright: any) {
  return playwright.request.newContext({
    baseURL: "http://localhost:8090",
    extraHTTPHeaders: {
      Authorization:
        "Basic " + Buffer.from("admin:Demo@123").toString("base64"),
    },
  });
}
async function post(c: APIRequestContext, path: string, data: unknown = {}) {
  const r = await c.post("/api" + path, { data });
  expect(r.ok(), await r.text()).toBeTruthy();
  const text = await r.text();
  return text ? JSON.parse(text) : undefined;
}
async function patient(c: APIRequestContext, insured = false) {
  return post(c, "/patients", {
    name: "TEST FLOW " + Date.now(),
    birthYear: 1990,
    sex: "Nam",
    phone: "",
    allergy: "Demo",
    insuranceNumber: insured ? "BHYT-DEMO" : "",
    insuranceUntil: insured ? "2030-12-31" : "",
  });
}
async function encounter(c: APIRequestContext, p: any, payer = "SELF") {
  return post(c, "/encounters", {
    patientId: p.id,
    payer,
    insurancePercent: payer === "BHYT" ? 80 : 0,
    room: "Nội tổng hợp",
    priority: false,
  });
}
async function exam(
  c: APIRequestContext,
  id: number,
  disposition = "COMPLETE",
) {
  const r = await c.put("/api/encounters/" + id + "/exam", {
    data: {
      diagnosis: "Mô phỏng",
      vitals: "Demo",
      clinicalNote: "Test flow",
      disposition,
      followup: "",
    },
  });
  expect(r.ok(), await r.text()).toBeTruthy();
}
const payment = {
  discountPercent: 0,
  sponsor: 0,
  otherSupport: 0,
  source: "",
  method: "CASH",
};
test("BHYT: tách giá chênh lệch, trả thẻ và xuất PDF", async ({
  playwright,
}) => {
  const c = await setup(playwright),
    p = await patient(c, true),
    e = await encounter(c, p, "BHYT"),
    r = await post(c, `/encounters/${e.id}/payments`, payment);
  expect(r.insurance).toBe(40000);
  expect(r.amount).toBe(60000);
  await exam(c, e.id);
  expect(
    (
      await c.post(`/api/encounters/${e.id}/close`, {
        data: { outcome: "Demo" },
      })
    ).status(),
  ).toBe(400);
  await post(c, `/encounters/${e.id}/card-return`);
  await post(c, `/encounters/${e.id}/close`, { outcome: "Hoàn tất" });
  const pdf = await c.get(`/api/reports/receipts/${r.id}.pdf`);
  expect(pdf.ok()).toBeTruthy();
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  await c.dispose();
});
test("Hoàn DV theo phân bổ sau miễn giảm; chặn hoàn hai lần", async ({
  playwright,
}) => {
  const c = await setup(playwright),
    p = await patient(c),
    e = await encounter(c, p),
    o = await post(c, `/encounters/${e.id}/orders`, { code: "US" });
  await post(c, `/encounters/${e.id}/payments`, {
    ...payment,
    discountPercent: 30,
  });
  const r = await post(c, `/orders/${o.id}/refunds`, {
    reason: "Không sử dụng",
  });
  expect(r.amount).toBe(105000);
  await post(c, `/refunds/${r.id}/approve`);
  expect((await c.post(`/api/refunds/${r.id}/approve`)).status()).toBe(400);
  await exam(c, e.id);
  await post(c, `/encounters/${e.id}/close`, { outcome: "Demo hoàn" });
  await c.dispose();
});
test("Kho: bảo toàn tồn và chặn xác nhận nhập lặp", async ({ playwright }) => {
  const c = await setup(playwright);
  let d = await (await c.get("/api/state")).json();
  const from = d.stock.find((s: any) => s.warehouse === "MAIN"),
    to = d.stock.find((s: any) => s.warehouse === "WARD"),
    sum = d.stock.reduce((s: number, v: any) => s + v.quantity, 0);
  const t = await post(c, "/transfers", {
    fromItemId: from.id,
    toItemId: to.id,
    quantity: 10,
  });
  await post(c, `/transfers/${t.id}/approve`);
  d = await (await c.get("/api/state")).json();
  expect(d.stock.reduce((s: number, v: any) => s + v.quantity, 0) + 10).toBe(
    sum,
  );
  await post(c, `/transfers/${t.id}/receive`);
  d = await (await c.get("/api/state")).json();
  expect(d.stock.reduce((s: number, v: any) => s + v.quantity, 0)).toBe(sum);
  expect((await c.post(`/api/transfers/${t.id}/receive`)).status()).toBe(400);
  await c.dispose();
});
test("Nội trú: KHTH, tạm ứng, giường, CLS, thuốc, suất ăn, trả thuốc, ra viện", async ({
  playwright,
}) => {
  const c = await setup(playwright),
    p = await patient(c),
    e = await encounter(c, p);
  await exam(c, e.id, "ADMIT");
  await post(c, `/encounters/${e.id}/payments`, payment);
  await post(c, `/encounters/${e.id}/admission-file`);
  await post(c, `/encounters/${e.id}/deposits`, {
    amount: 1000000,
    method: "CASH",
  });
  const beforeAdmission = await (await c.get("/api/state")).json();
  await post(c, `/encounters/${e.id}/admit`, {
    bed: [
      "Nội A-01",
      "Nội A-02",
      "Nội B-01",
      "Ngoại A-01",
      "Ngoại A-02",
      "Nhi A-01",
    ].find(
      (b) =>
        !beforeAdmission.encounters.some((v: any) => !v.closed && v.bed === b),
    ),
    department: "Nội",
  });
  await post(c, `/encounters/${e.id}/progress`, {
    text: "Theo dõi / chăm sóc mô phỏng",
  });
  const o = await post(c, `/encounters/${e.id}/orders`, { code: "CBC" });
  for (const resultText of ["", "", "Kết quả demo"])
    await post(c, `/orders/${o.id}/advance`, { resultText });
  await post(c, `/encounters/${e.id}/prescriptions`, {
    quantity: 10,
    instruction: "Giả lập",
  });
  let d = await (await c.get("/api/state")).json();
  const rx = d.prescriptions.find((r: any) => r.encounterId === e.id);
  await post(c, `/prescriptions/${rx.id}/dispense`);
  for (const type of ["MEAL", "BLOOD", "DRUG_RETURN"]) {
    const t = await post(c, "/care-tasks", {
      encounterId: e.id,
      type,
      quantity: type === "DRUG_RETURN" ? 2 : 1,
      prescriptionId: type === "DRUG_RETURN" ? rx.id : null,
      note: "Mô phỏng thực hành",
    });
    await post(c, `/care-tasks/${t.id}/advance`, {
      approvalNote: "Kiểm tra mô phỏng đạt",
    });
    if (type !== "DRUG_RETURN") {
      await post(c, `/care-tasks/${t.id}/advance`);
      await post(c, `/care-tasks/${t.id}/advance`);
    }
  }
  const r = await post(c, `/encounters/${e.id}/payments`, payment);
  expect(r.depositRefund).toBe(950000);
  await post(c, `/encounters/${e.id}/close`, { outcome: "Ra viện demo" });
  await post(c, `/encounters/${e.id}/archive`);
  d = await (await c.get("/api/state")).json();
  expect(d.encounters.find((v: any) => v.id === e.id).bed).toBeNull();
  expect(d.encounters.find((v: any) => v.id === e.id).archived).toBe(true);
  await c.dispose();
});
