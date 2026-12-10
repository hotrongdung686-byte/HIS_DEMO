import { useState } from "react";
import { Alert, Button, Card, Input, Select, Space, Table, Tag } from "antd";
import {
  MedicineBoxOutlined,
  SearchOutlined,
  ShopOutlined,
  SwapOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { labels, pharmacyCatalog, type State } from "../types";
import { searchText } from "../workflow-utils";

const tag = (s: string) => (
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

export function PharmacyDispenseView({
  data: d,
  canDispense,
  onDispense,
}: {
  data: State;
  canDispense: boolean;
  onDispense: (prescriptionId: number) => void;
}) {
  const [rxSearch, setRxSearch] = useState("");
  const [rxFilter, setRxFilter] = useState("ALL");
  const name = (id: number) =>
    d.encounters.find((e) => e.id === id)?.patientName || "#" + id;

  return (
    <>
      <Alert
        type="warning"
        showIcon
        message="Đơn thuốc dùng mặt hàng giả lập; không có hướng dẫn điều trị. Thuốc chưa được tính viện phí trong phiên bản này."
      />
      <Card
        title="Đơn thuốc & cấp phát"
        className="section"
        extra={
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              aria-label="Tìm đơn thuốc"
              placeholder="Tìm tên NB, mã đợt, thuốc…"
              value={rxSearch}
              onChange={(ev) => setRxSearch(ev.target.value)}
              style={{ width: 220 }}
            />
            <Select
              aria-label="Lọc trạng thái đơn"
              value={rxFilter}
              onChange={setRxFilter}
              style={{ width: 160 }}
              options={[
                { value: "ALL", label: "Tất cả trạng thái" },
                { value: "PENDING", label: "Chờ cấp" },
                { value: "DISPENSED", label: "Đã cấp" },
              ]}
            />
          </Space>
        }
      >
        <Table
          rowKey="id"
          scroll={{ x: "max-content" }}
          dataSource={d.prescriptions.filter((r) => {
            const enc = d.encounters.find((x) => x.id === r.encounterId);
            return (
              (rxFilter === "ALL" || r.status === rxFilter) &&
              searchText(
                `${enc?.patientName || ""} ${r.encounterId} ${r.name} ${r.instruction}`,
              ).includes(searchText(rxSearch))
            );
          })}
          columns={[
            {
              title: "Người bệnh",
              render: (_, r) => (
                <>
                  <b>{name(r.encounterId)}</b>
                  <div className="sub">Đợt #{r.encounterId}</div>
                </>
              ),
            },
            { title: "Thuốc", dataIndex: "name" },
            { title: "SL", dataIndex: "quantity" },
            { title: "Hướng dẫn", dataIndex: "instruction" },
            {
              title: "Điều kiện cấp",
              render: (_, r) => {
                const enc = d.encounters.find((x) => x.id === r.encounterId);
                if (r.status !== "PENDING")
                  return <Tag color="green">Hoàn tất</Tag>;
                if (enc?.closed) return <Tag>Đợt đã đóng</Tag>;
                const unpaid = d.orders.some(
                  (o) =>
                    o.encounterId === r.encounterId &&
                    !o.receiptId &&
                    o.status !== "CANCELLED",
                );
                return unpaid && !enc?.bed ? (
                  <Tag color="gold">Chờ thu viện phí</Tag>
                ) : (
                  <Tag color="blue">
                    {enc?.bed ? "Nội trú · Sẵn sàng" : "Sẵn sàng cấp"}
                  </Tag>
                );
              },
            },
            { title: "Trạng thái", render: (_, r) => tag(r.status) },
            {
              title: "",
              render: (_, r) => {
                const enc = d.encounters.find((x) => x.id === r.encounterId);
                const blocked =
                  !enc ||
                  enc.closed ||
                  (!enc.bed &&
                    d.orders.some(
                      (o) =>
                        o.encounterId === r.encounterId &&
                        !o.receiptId &&
                        o.status !== "CANCELLED",
                    ));
                return (
                  r.status === "PENDING" && (
                    <Button
                      size="small"
                      type="primary"
                      disabled={!canDispense || blocked}
                      onClick={() => onDispense(r.id)}
                    >
                      Cấp phát
                    </Button>
                  )
                );
              },
            },
          ]}
        />
      </Card>
    </>
  );
}

export function StockManagementView({
  data: d,
  canCreateTransfer,
  canApprove,
  canReceive,
  onCreateTransfer,
  onApprove,
  onReceive,
}: {
  data: State;
  canCreateTransfer: boolean;
  canApprove: boolean;
  canReceive: boolean;
  onCreateTransfer: () => void;
  onApprove: (id: number) => void;
  onReceive: (id: number) => void;
}) {
  const [stockSearch, setStockSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const stockCategory = (code: string) =>
    pharmacyCatalog.find((x) => x.code === code)?.category || "DRUG";

  const filteredStock = d.stock.filter((s) => {
    const cat = stockCategory(s.code);
    return (
      (warehouseFilter === "ALL" || s.warehouse === warehouseFilter) &&
      (categoryFilter === "ALL" || cat === categoryFilter) &&
      searchText(`${s.code} ${s.name} ${s.lot} ${labels[s.warehouse] || ""}`).includes(
        searchText(stockSearch),
      )
    );
  });

  return (
    <>
      <Card
        title={
          <Space>
            <ShopOutlined />
            <span>Tồn thuốc & vật tư y tế theo kho</span>
          </Space>
        }
        extra={
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              aria-label="Tìm thuốc hoặc vật tư"
              placeholder="Tìm tên, mã, lô…"
              value={stockSearch}
              onChange={(ev) => setStockSearch(ev.target.value)}
              style={{ width: 200 }}
            />
            <Select
              aria-label="Lọc phân loại"
              value={categoryFilter}
              onChange={setCategoryFilter}
              style={{ width: 150 }}
              options={[
                { value: "ALL", label: "Tất cả loại" },
                { value: "DRUG", label: "Thuốc" },
                { value: "SUPPLY", label: "Vật tư y tế" },
              ]}
            />
            <Select
              aria-label="Lọc kho"
              value={warehouseFilter}
              onChange={setWarehouseFilter}
              style={{ width: 150 }}
              options={[
                { value: "ALL", label: "Tất cả kho" },
                { value: "MAIN", label: "Kho chính" },
                { value: "PHARMACY", label: "Kho phát thuốc" },
                { value: "WARD", label: "Tủ trực" },
              ]}
            />
          </Space>
        }
      >
        <Table
          rowKey="id"
          scroll={{ x: "max-content" }}
          dataSource={filteredStock}
          columns={[
            { title: "Mã", dataIndex: "code" },
            {
              title: "Phân loại",
              render: (_, s) => {
                const cat = stockCategory(s.code);
                return cat === "SUPPLY" ? (
                  <Tag icon={<ToolOutlined />} color="purple">
                    Vật tư y tế
                  </Tag>
                ) : (
                  <Tag icon={<MedicineBoxOutlined />} color="blue">
                    Thuốc
                  </Tag>
                );
              },
            },
            { title: "Tên mặt hàng", dataIndex: "name" },
            { title: "ĐVT", dataIndex: "unit" },
            { title: "Kho", render: (_, s) => labels[s.warehouse] },
            { title: "Lô", dataIndex: "lot" },
            { title: "Hạn dùng", dataIndex: "expires" },
            {
              title: "Tồn thực tế",
              render: (_, s) => <b>{s.quantity.toLocaleString("vi-VN")}</b>,
            },
          ]}
        />
      </Card>
      <Card
        className="section"
        title={
          <Space>
            <SwapOutlined />
            <span>Phiếu lĩnh / chuyển kho</span>
          </Space>
        }
        extra={
          <Button
            disabled={!canCreateTransfer}
            type="primary"
            onClick={onCreateTransfer}
          >
            + Lập phiếu
          </Button>
        }
      >
        <Table
          rowKey="id"
          scroll={{ x: "max-content" }}
          dataSource={d.transfers}
          columns={[
            { title: "Mã", dataIndex: "id" },
            {
              title: "Kho xuất → nhận",
              render: (_, t) =>
                [t.fromItemId, t.toItemId]
                  .map(
                    (id) =>
                      labels[
                        d.stock.find((s) => s.id === id)?.warehouse || ""
                      ] || id,
                  )
                  .join(" → "),
            },
            { title: "Số lượng", dataIndex: "quantity" },
            { title: "Trạng thái", render: (_, t) => tag(t.status) },
            {
              title: "",
              render: (_, t) =>
                t.status === "PENDING" ? (
                  <Button
                    size="small"
                    type="primary"
                    disabled={!canApprove}
                    onClick={() => onApprove(t.id)}
                  >
                    Duyệt xuất
                  </Button>
                ) : t.status === "IN_TRANSIT" ? (
                  <Button
                    size="small"
                    type="primary"
                    disabled={!canReceive}
                    onClick={() => onReceive(t.id)}
                  >
                    Xác nhận nhập
                  </Button>
                ) : null,
            },
          ]}
        />
        <Alert
          type="info"
          message="Duyệt xuất giảm tồn kho xuất; xác nhận nhập tăng tồn kho nhận. Hàng đang chuyển chưa được tính vào tồn nhận."
        />
      </Card>
    </>
  );
}
