import type { Encounter, Order, State } from "./types";

export const searchText = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();

export function visitWork(data: State, visit: Encounter) {
  const orders = data.orders.filter(
    (o) => o.encounterId === visit.id && o.status !== "CANCELLED",
  );
  const tests = orders.filter((o) => o.kind !== "EXAM");
  const drugs = data.prescriptions.filter((p) => p.encounterId === visit.id);
  return {
    unpaid: orders.filter((o) => !o.receiptId),
    pendingTests: tests.filter((o) => o.status !== "COMPLETED"),
    completedTests: tests.filter((o) => o.status === "COMPLETED"),
    pendingDrugs: drugs.filter((p) => p.status === "PENDING"),
  };
}

export function collectionQueue(data: State) {
  return data.encounters
    .filter((e) => !e.closed && visitWork(data, e).unpaid.length > 0)
    .sort((a, b) => Number(b.priority) - Number(a.priority) || a.id - b.id);
}

export function ancillaryStep(data: State, order: Order) {
  if (order.kind === "EXAM") return;
  const action = {
    ORDERED: order.kind === "LAB" ? "Lấy mẫu" : "Bắt đầu thực hiện",
    SAMPLED: "Bắt đầu xét nghiệm",
    PROCESSING: "Trả kết quả",
  }[order.status];
  if (!action) return;

  const visit = data.encounters.find((visit) => visit.id === order.encounterId);
  let blocked: string | undefined;
  if (!visit || visit.closed)
    blocked = "Đợt khám đã kết thúc hoặc không còn trong danh sách";
  else if (
    data.refunds.some(
      (refund) => refund.orderId === order.id && refund.status === "PENDING",
    )
  )
    blocked = "Đang chờ duyệt hoàn phí";
  else if (!order.receiptId && !visit.bed)
    blocked = "Chờ thu ngân quyết toán dịch vụ này";
  return { action, blocked };
}
