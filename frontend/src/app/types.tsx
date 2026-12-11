import { Tag } from "antd";
import { labels } from "../types";
import type { State } from "../types";

export const rooms = ["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"];

export const emptyState: State = {
  patients: [],
  encounters: [],
  orders: [],
  receipts: [],
  refunds: [],
  prescriptions: [],
  stock: [],
  transfers: [],
  appointments: [],
  audit: [],
  events: [],
};

export const fmt = (s: string) => new Date(s).toLocaleString("vi-VN");

export const tag = (s: string) => (
  <Tag
    color={
      ["CLOSED", "COMPLETED", "DISPENSED", "RECEIVED", "APPROVED"].includes(s)
        ? "green"
        : ["WAITING", "PENDING", "ORDERED", "IN_TRANSIT"].includes(s)
          ? "gold"
          : "blue"
    }
  >
    {labels[s] || s}
  </Tag>
);

export const options = (xs: string[]) =>
  xs.map((v) => ({ value: v, label: labels[v] || v }));

export type Field = {
  name: string;
  label: string;
  type?:
    | "number"
    | "text"
    | "textarea"
    | "select"
    | "switch"
    | "datetime-local"
    | "date";
  options?: { value: string | number; label: string }[];
  required?: boolean;
  initial?: unknown;
  min?: number;
  max?: number;
};

export type Dialog = {
  title: string;
  fields: Field[];
  submit: (v: Record<string, any>) => Promise<unknown>;
};
