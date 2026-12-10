import { describe, it, expect } from "vitest";
import { bill } from "./types";
import type { Order } from "./types";
const lines = [
  { price: 100000, insuranceAmount: 40000 },
  { price: 150000, insuranceAmount: 80000 },
] as Order[];
describe("Hiển thị viện phí", () => {
  it("tách giá chênh lệch và phần BHYT mô phỏng", () => {
    expect(bill(lines).net).toBe(130000);
    expect(bill(lines).insurance).toBe(120000);
  });
  it("miễn giảm trên phần NB trả rồi trừ nguồn hỗ trợ", () => {
    expect(bill(lines, 30, 20000, 10000).net).toBe(61000);
  });
  it("không làm tròn sai số lẻ", () => {
    expect(
      bill([{ price: 100001, insuranceAmount: 0 }] as Order[], 30).net,
    ).toBe(70001);
  });
  it("không có dịch vụ không phát sinh phí", () => {
    expect(bill([]).net).toBe(0);
  });
});
