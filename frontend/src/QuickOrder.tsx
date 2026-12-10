import { useRef, useState } from "react";
import { App, Button, Select, Space } from "antd";
import {
  ExperimentOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  ScanOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { api } from "./api";
import { catalog, labels, money, type Order } from "./types";
import { searchText } from "./workflow-utils";

const quickCodes = ["CBC", "BIO-18", "US", "XR", "ECG", "IV-DRIP"];

const kindIcon = (kind: string) =>
  kind === "LAB" ? (
    <ExperimentOutlined />
  ) : kind === "IMAGING" ? (
    <ScanOutlined />
  ) : kind === "PROCEDURE" ? (
    <ToolOutlined />
  ) : (
    <MedicineBoxOutlined />
  );

export default function QuickOrder({
  encounterId,
  orders,
  onSaved,
}: {
  encounterId: number;
  orders: Order[];
  onSaved: () => Promise<void>;
}) {
  const [code, setCode] = useState<string>();
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const { message, modal } = App.useApp();

  async function add(selectedCode?: string) {
    const target = selectedCode || code;
    if (!target || lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      await api(`/encounters/${encounterId}/orders`, "POST", { code: target });
      await onSaved();
      if (!selectedCode) setCode(undefined);
      message.success("Đã thêm chỉ định");
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  function review(selectedCode?: string) {
    const target = selectedCode || code;
    const service = catalog.find((c) => c.code === target);
    if (
      service &&
      orders.some((o) => o.name === service.name && o.status !== "CANCELLED")
    ) {
      modal.confirm({
        title: "Dịch vụ đã có trong đợt khám",
        content: service.name,
        okText: "Thêm một chỉ định nữa",
        cancelText: "Kiểm tra lại",
        onOk: () => add(target),
      });
    } else void add(target);
  }

  const grouped = (["LAB", "IMAGING", "PROCEDURE", "EXAM"] as const).map(
    (kind) => ({
      label: labels[kind] || kind,
      options: catalog
        .filter((c) => c.kind === kind)
        .map((c) => ({
          value: c.code,
          label: `${c.name} · ${money(c.price)}`,
        })),
    }),
  );

  return (
    <div className="quick-order-wrap">
      <div className="quick-order">
        <Select
          showSearch
          allowClear
          aria-label="Chọn dịch vụ chỉ định"
          placeholder="Tìm dịch vụ xét nghiệm, CĐHA, thủ thuật…"
          value={code}
          onChange={setCode}
          disabled={saving}
          filterOption={(input, option) =>
            searchText(String(option?.label || "")).includes(searchText(input))
          }
          options={grouped}
        />
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={!code}
          loading={saving}
          onClick={() => review()}
        >
          Thêm chỉ định
        </Button>
      </div>
      <Space wrap size={[6, 6]} className="quick-order-chips">
        <span className="quick-order-chip-label">Chọn nhanh:</span>
        {quickCodes.map((qCode) => {
          const svc = catalog.find((c) => c.code === qCode);
          if (!svc) return null;
          return (
            <Button
              key={svc.code}
              size="small"
              icon={kindIcon(svc.kind)}
              disabled={saving}
              onClick={() => review(svc.code)}
            >
              {svc.name}
            </Button>
          );
        })}
      </Space>
    </div>
  );
}
