import { describe, expect, it } from "vitest";
import { collectionQueue, searchText, visitWork } from "./workflow-utils";
import type { State, Encounter, Order } from "./types";

describe("work queues", () => {
  const encounter = (id: number, extra = {}) =>
    ({ id, closed: false, priority: false, ...extra }) as Encounter;
  const order = (encounterId: number, extra = {}) =>
    ({
      encounterId,
      kind: "EXAM",
      status: "ORDERED",
      receiptId: null,
      ...extra,
    }) as Order;
  it("only sends unsettled, open visits to cashier, with priority then arrival order", () => {
    const data = {
      encounters: [
        encounter(1),
        encounter(2),
        encounter(3),
        encounter(4, { closed: true }),
        encounter(5, { priority: true }),
        encounter(6),
      ],
      orders: [
        order(1, { receiptId: 10 }),
        order(2, { status: "CANCELLED" }),
        order(3),
        order(4),
        order(5),
      ],
      prescriptions: [],
    } as unknown as State;
    expect(collectionQueue(data).map((e) => e.id)).toEqual([5, 3]);
  });
  it("does not count cancelled tests, exams or another visit as waiting results", () => {
    const data = {
      orders: [
        order(1),
        order(1, { kind: "LAB", status: "CANCELLED" }),
        order(1, { kind: "LAB", status: "COMPLETED" }),
        order(1, { kind: "IMAGING" }),
        order(2, { kind: "LAB" }),
      ],
      prescriptions: [],
    } as unknown as State;
    expect(visitWork(data, encounter(1)).pendingTests).toHaveLength(1);
    expect(visitWork(data, encounter(1)).completedTests).toHaveLength(1);
  });
  it("finds Vietnamese names with or without accents", () => {
    expect(searchText("  HỒ TRỌNG DŨNG ")).toBe("ho trong dung");
  });
});
