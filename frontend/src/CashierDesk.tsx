import { useEffect, useRef, useState } from "react";
import {
  App,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from "antd";
import {
  ArrowRightOutlined,
  FileTextOutlined,
  PrinterOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { api, pdf } from "./api";
import {
  bill,
  labels,
  money,
  type Order,
  type Receipt,
  type State,
} from "./types";
import PaymentPanel, { type PaymentSummary } from "./PaymentPanel";
import "./cashier.css";
import { collectionQueue } from "./workflow-utils";

const date = (value?: string) =>
  value ? new Date(value).toLocaleString("vi-VN") : "—";
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
const kinds: Record<string, string> = {
  EXAM: "Khám bệnh",
  LAB: "Xét nghiệm",
  IMAGING: "Chẩn đoán hình ảnh",
  PROCEDURE: "Thủ thuật",
};
type ServiceRow = Partial<Order> & {
  key: string;
  group?: boolean;
  children?: ServiceRow[];
};
export default function CashierDesk({
  data: d,
  editable,
  onUpdated,
  onOpen,
  onReceipt,
}: {
  data: State;
  editable: boolean;
  onUpdated: () => Promise<void>;
  onOpen: (id: number, tab?: string) => void;
  onReceipt: (r: Receipt) => void;
}) {
  const { message } = App.useApp();
  const [selectedId, setSelectedId] = useState<number>(),
    [filter, setFilter] = useState("UNPAID"),
    [search, setSearch] = useState("");
  const [tab, setTab] = useState("services"),
    [receiptsOpen, setReceiptsOpen] = useState(false),
    [ledgerSearch, setLedgerSearch] = useState("");
  const [operation, setOperation] = useState<"deposit" | "refund" | null>(null),
    [saving, setSaving] = useState(false),
    [refreshing, setRefreshing] = useState(false);
  const [financial, setFinancial] = useState<PaymentSummary>();
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [form] = Form.useForm();
  const paymentArea = useRef<HTMLDivElement>(null);
  const visits = [...d.encounters].sort(
    (a, b) => Number(a.closed) - Number(b.closed) || b.id - a.id,
  );
  const readyForCollection = collectionQueue(d);
  const e =
    visits.find((v) => v.id === selectedId) ||
    readyForCollection[0] ||
    visits.find((v) => !v.closed) ||
    visits[0];
  const patient = d.patients.find((p) => p.id === e?.patientId);
  useEffect(() => {
    if (e && selectedId !== e.id) setSelectedId(e.id);
  }, [e?.id, selectedId]);
  const orders = d.orders.filter((o) => o.encounterId === e?.id);
  const pending = orders.filter(
    (o) => !o.receiptId && o.status !== "CANCELLED",
  );
  const receipts = d.receipts
    .filter((r) => r.encounterId === e?.id)
    .sort((a, b) => b.id - a.id);
  const base = bill(pending),
    balance = e?.depositBalance || 0;
  const totals =
    financial?.encounterId === e?.id
      ? financial
      : { due: Math.max(0, base.net - balance), net: base.net };
  const grossPaid = receipts
    .filter((r) => r.type === "PAYMENT")
    .reduce((sum, r) => sum + r.amount + r.depositUsed, 0);
  const refundedTotal = receipts
    .filter((r) => r.type === "SERVICE_REFUND")
    .reduce((sum, r) => sum + Math.abs(r.amount), 0);
  const paid = Math.max(0, grossPaid - refundedTotal);
  function select(id: number) {
    if (paymentBusy) return;
    setSelectedId(id);
    setFilter("UNPAID");
    setSearch("");
    setTab("services");
    setOperation(null);
  }
  function next() {
    if (paymentBusy) return;
    const list = readyForCollection;
    if (!list.length) return;
    const index = list.findIndex((v) => v.id === e?.id);
    select(list[(index + 1) % list.length].id);
  }
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        operation ||
        receiptsOpen ||
        document.querySelector('.ant-modal-wrap:not([style*="display: none"])')
      )
        return;
      if (event.key === "F1") {
        event.preventDefault();
        next();
      }
      if (event.key === "F2") {
        event.preventDefault();
        setReceiptsOpen(true);
      }
      if (event.key === "F12") {
        event.preventDefault();
        paymentArea.current?.scrollIntoView({
          block: "center",
          behavior: "smooth",
        });
        paymentArea.current
          ?.querySelector<HTMLButtonElement>(".payment-submit")
          ?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [e?.id, d.encounters, d.orders, operation, receiptsOpen, paymentBusy]);
  async function reload() {
    setRefreshing(true);
    try {
      await onUpdated();
    } finally {
      setRefreshing(false);
    }
  }
  async function print(r: Receipt) {
    try {
      await pdf(r.id);
    } catch (error) {
      message.error((error as Error).message);
    }
  }
  async function saveOperation(values: Record<string, unknown>) {
    if (!e || saving) return;
    setSaving(true);
    try {
      await api(
        `/encounters/${e.id}/${operation === "deposit" ? "deposits" : "deposit-refund"}`,
        "POST",
        values,
      );
      await onUpdated();
      setOperation(null);
      message.success("Đã cập nhật chứng từ");
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const receiptColumns = [
    { title: "Số phiếu", dataIndex: "id", render: (id: number) => `#${id}` },
    {
      title: "Loại chứng từ",
      dataIndex: "type",
      render: (type: string) => labels[type] || type,
    },
    { title: "Thời gian", dataIndex: "createdAt", render: date },
    {
      title: "Phương thức",
      dataIndex: "method",
      render: (m: string) => labels[m] || m,
    },
    { title: "Số tiền", dataIndex: "amount", render: (n: number) => money(n) },
    {
      title: "",
      key: "actions",
      render: (_: unknown, r: Receipt) => (
        <Space>
          <Button size="small" onClick={() => onReceipt(r)}>
            Xem
          </Button>
          <Button
            size="small"
            aria-label={`In phiếu ${r.id}`}
            icon={<PrinterOutlined />}
            onClick={() => print(r)}
          />
        </Space>
      ),
    },
  ];
  const filtered = orders.filter(
    (o) =>
      (filter === "ALL" ||
        (filter === "UNPAID"
          ? !o.receiptId && o.status !== "CANCELLED"
          : !!o.receiptId)) &&
      normalize(o.name).includes(normalize(search)),
  );
  const groups: ServiceRow[] = Array.from(
    new Set(filtered.map((o) => o.kind)),
  ).map((kind) => {
    const children = filtered
      .filter((o) => o.kind === kind)
      .map((o) => ({ ...o, key: `order-${o.id}` }));
    return {
      key: kind,
      group: true,
      name: kinds[kind] || kind,
      price: children.reduce((s, o) => s + o.price, 0),
      insuranceAmount: children.reduce((s, o) => s + o.insuranceAmount, 0),
      children,
    };
  });
  const ledger = d.receipts
    .filter((r) =>
      normalize(
        `#${r.id} ${r.encounterId} ${d.encounters.find((v) => v.id === r.encounterId)?.patientName || ""}`,
      ).includes(normalize(ledgerSearch)),
    )
    .sort((a, b) => b.id - a.id);
  return (
    <div className="cashier-desk">
      <div className="cashier-heading">
        <div>
          <span className="cashier-eyebrow">VIỆN PHÍ / QUẦY THU NGÂN 01</span>
          <h1>Thu ngân & BHYT</h1>
        </div>
        <Space wrap>
          <Tag color="blue">
            {readyForCollection.length} lượt còn khoản thu
          </Tag>
          <Tag color="green">
            {visits.filter((v) => !v.closed).length} lượt đang phục vụ
          </Tag>
        </Space>
      </div>
      <div className="cashier-toolbar">
        <Select
          aria-label="Tìm người bệnh thu ngân"
          disabled={paymentBusy}
          showSearch
          value={e?.id}
          suffixIcon={<SearchOutlined />}
          placeholder="Tìm mã NB, tên hoặc mã hồ sơ"
          className="cashier-patient-select"
          optionFilterProp="searchText"
          filterOption={(input, option) =>
            normalize(String(option?.searchText || "")).includes(
              normalize(input),
            )
          }
          onChange={select}
          options={visits.map((v) => ({
            value: v.id,
            label: `${v.patientName} · HS${String(v.id).padStart(6, "0")}`,
            searchText: `${v.patientName} NB${String(v.patientId).padStart(5, "0")} ${v.patientId} HS${String(v.id).padStart(6, "0")} ${v.id}`,
          }))}
        />
        <Button
          icon={<FileTextOutlined />}
          onClick={() => setReceiptsOpen(true)}
        >
          Danh sách phiếu thu <kbd>F2</kbd>
        </Button>
        <div className="cashier-toolbar-spacer" />
        <Button
          aria-label="Làm mới thu ngân"
          icon={<ReloadOutlined />}
          loading={refreshing}
          onClick={reload}
        />
        <Button
          type="primary"
          icon={<ArrowRightOutlined />}
          disabled={paymentBusy || !readyForCollection.length}
          onClick={next}
        >
          Người còn khoản thu ({readyForCollection.length}) <kbd>F1</kbd>
        </Button>
      </div>
      {!e ? (
        <Empty description="Chưa có người bệnh để thu viện phí" />
      ) : (
        <>
          <div className="cashier-overview">
            <section className="cashier-identity cashier-box">
              <div className="cashier-avatar">
                <UserOutlined />
              </div>
              <h2>{e.patientName}</h2>
              <Tag color={e.payer === "BHYT" ? "cyan" : "blue"}>
                {labels[e.payer] || e.payer}
              </Tag>
              <dl>
                <dt>Mã người bệnh</dt>
                <dd>NB{String(e.patientId).padStart(5, "0")}</dd>
                <dt>Mã hồ sơ</dt>
                <dd>HS{String(e.id).padStart(6, "0")}</dd>
                <dt>Phòng khám</dt>
                <dd>{e.room}</dd>
              </dl>
              <Button block onClick={() => onOpen(e.id, "billing")}>
                Mở hồ sơ
              </Button>
            </section>
            <section className="cashier-box cashier-person">
              <h3>Thông tin người bệnh</h3>
              <div className="cashier-info-grid">
                {[
                  [
                    "Ngày sinh",
                    patient?.birthDate
                      ? patient.birthDate.split("-").reverse().join("/")
                      : String(patient?.birthYear || "—"),
                  ],
                  ["Giới tính", patient?.sex],
                  ["Vào viện", date(e.createdAt)],
                  ["Số điện thoại", patient?.phone],
                  ["Địa chỉ", patient?.address],
                  ["Số thẻ BHYT", patient?.insuranceNumber],
                  ["Đối tượng", labels[e.payer]],
                  ["Trạng thái khám", labels[e.status] || e.status],
                  ["Chẩn đoán", e.diagnosis],
                  [
                    "Khoa / giường",
                    [e.department, e.bed].filter(Boolean).join(" · "),
                  ],
                  [
                    "Mức hưởng ghi nhận",
                    e.payer === "BHYT"
                      ? `${e.insurancePercent}% · chưa xác minh BHXH`
                      : "Không áp dụng",
                  ],
                  ["Hạn thẻ", patient?.insuranceUntil],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value || "—"}</strong>
                  </div>
                ))}
              </div>
            </section>
            <section className="cashier-box cashier-amounts">
              <h3>Thông tin số tiền</h3>
              <dl>
                <div>
                  <dt>Tạm ứng còn giữ</dt>
                  <dd>{money(balance)}</dd>
                </div>
                <div>
                  <dt>Dịch vụ chưa thu</dt>
                  <dd>{money(base.gross)}</dd>
                </div>
                <div>
                  <dt>BHYT mô phỏng</dt>
                  <dd>{money(base.insurance)}</dd>
                </div>
                <div>
                  <dt>Đã quyết toán</dt>
                  <dd>{money(paid)}</dd>
                </div>
                <div className="cashier-due">
                  <dt>Thu thêm dự kiến</dt>
                  <dd>{money(totals.due)}</dd>
                </div>
              </dl>
              <small>
                Số tiền cập nhật theo miễn giảm, hỗ trợ và đối trừ tạm ứng bên
                dưới.
              </small>
            </section>
            <section className="cashier-box cashier-receipt-list">
              <h3>
                Phiếu thu của người bệnh <span>{receipts.length}</span>
              </h3>
              <button
                className="cashier-unpaid"
                onClick={() => {
                  setTab("services");
                  setFilter("UNPAID");
                }}
              >
                <span>Chưa thanh toán · {pending.length} DV</span>
                <b>{money(base.net)}</b>
              </button>
              <div className="cashier-receipt-scroll">
                {receipts.length ? (
                  receipts.map((r) => (
                    <button key={r.id} onClick={() => onReceipt(r)}>
                      <span>
                        <FileTextOutlined /> #{r.id} ·{" "}
                        {labels[r.type] || r.type}
                        <small>
                          {date(r.createdAt)} · {labels[r.method] || r.method}
                        </small>
                      </span>
                      <b>{money(r.amount)}</b>
                    </button>
                  ))
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Chưa có phiếu thu"
                  />
                )}
              </div>
            </section>
          </div>
          <div className="cashier-workarea">
            <section className="cashier-box cashier-services">
              <Tabs
                activeKey={tab}
                onChange={setTab}
                items={[
                  {
                    key: "services",
                    label: `Dịch vụ (${orders.length})`,
                    children: (
                      <>
                        <div className="cashier-service-tools">
                          <Input
                            prefix={<SearchOutlined />}
                            aria-label="Tìm dịch vụ thu ngân"
                            placeholder="Tìm tên dịch vụ"
                            value={search}
                            onChange={(ev) => setSearch(ev.target.value)}
                          />
                          <Select
                            aria-label="Lọc thanh toán dịch vụ"
                            value={filter}
                            onChange={setFilter}
                            options={[
                              { value: "UNPAID", label: "Chưa thanh toán" },
                              { value: "ALL", label: "Tất cả dịch vụ" },
                              { value: "PAID", label: "Đã thanh toán" },
                            ]}
                          />
                          <Tag>{filtered.length} dịch vụ</Tag>
                        </div>
                        <Table<ServiceRow>
                          size="small"
                          rowKey="key"
                          dataSource={groups}
                          pagination={false}
                          scroll={{ x: 740 }}
                          expandable={{
                            defaultExpandAllRows: true,
                            expandedRowKeys: groups.map((g) => g.key),
                            showExpandColumn: false,
                          }}
                          rowClassName={(r) =>
                            r.group ? "cashier-group-row" : ""
                          }
                          columns={[
                            {
                              title: "Dịch vụ / nhóm dịch vụ",
                              dataIndex: "name",
                              width: 310,
                              render: (name: string, r) => (
                                <span
                                  className={
                                    r.group ? "cashier-group-title" : ""
                                  }
                                >
                                  {r.group ? "▾ " : ""}
                                  {name}
                                  {!r.group && (
                                    <small className="cashier-service-id">
                                      DV{r.id}
                                    </small>
                                  )}
                                </span>
                              ),
                            },
                            {
                              title: "SL",
                              width: 50,
                              align: "right",
                              render: (_, r) =>
                                r.group ? r.children?.length : 1,
                            },
                            {
                              title: "Thành tiền",
                              dataIndex: "price",
                              align: "right",
                              width: 125,
                              render: (n: number) => money(n),
                            },
                            {
                              title: "BHYT",
                              dataIndex: "insuranceAmount",
                              align: "right",
                              width: 115,
                              render: (n: number) => money(n),
                            },
                            {
                              title: "Thực hiện",
                              width: 130,
                              render: (_, r) =>
                                r.group ? (
                                  ""
                                ) : (
                                  <Tag>
                                    {labels[r.status || ""] || r.status}
                                  </Tag>
                                ),
                            },
                            {
                              title: "Thanh toán",
                              width: 130,
                              render: (_, r) =>
                                r.group ? (
                                  ""
                                ) : r.refunded ? (
                                  <Tag color="orange">Đã hoàn</Tag>
                                ) : r.receiptId ? (
                                  <Button
                                    type="link"
                                    size="small"
                                    onClick={() => {
                                      const receipt = receipts.find(
                                        (x) => x.id === r.receiptId,
                                      );
                                      if (receipt) onReceipt(receipt);
                                    }}
                                  >
                                    Phiếu #{r.receiptId}
                                  </Button>
                                ) : r.status === "CANCELLED" ? (
                                  <Tag>Đã hủy</Tag>
                                ) : (
                                  <Tag color="red">Chưa thu</Tag>
                                ),
                            },
                          ]}
                        />
                        <div className="cashier-service-note">
                          Khung thanh toán tính toàn bộ dịch vụ chưa thu của hồ
                          sơ, không phụ thuộc bộ lọc đang xem. BHYT là số liệu
                          mô phỏng, chưa quyết toán với BHXH.
                        </div>
                      </>
                    ),
                  },
                  {
                    key: "deposits",
                    label: "Phiếu tạm ứng",
                    children: (
                      <>
                        <div className="cashier-service-tools">
                          <Button
                            type="primary"
                            disabled={!editable || e.closed}
                            onClick={() => {
                              form.resetFields();
                              setOperation("deposit");
                            }}
                          >
                            Thu tạm ứng
                          </Button>
                          <b>Số dư: {money(balance)}</b>
                        </div>
                        <Table
                          rowKey="id"
                          dataSource={receipts.filter(
                            (r) => r.type === "DEPOSIT",
                          )}
                          columns={receiptColumns}
                          scroll={{ x: 760 }}
                          size="small"
                        />
                      </>
                    ),
                  },
                  {
                    key: "refunds",
                    label: "Phiếu hoàn tiền",
                    children: (
                      <>
                        <div className="cashier-service-tools">
                          <Button
                            disabled={!editable || e.closed || balance <= 0}
                            onClick={() => {
                              form.resetFields();
                              setOperation("refund");
                            }}
                          >
                            Hoàn số dư tạm ứng
                          </Button>
                        </div>
                        <Table
                          rowKey="id"
                          dataSource={receipts.filter((r) =>
                            r.type.endsWith("_REFUND"),
                          )}
                          columns={receiptColumns}
                          scroll={{ x: 760 }}
                          size="small"
                        />
                      </>
                    ),
                  },
                  {
                    key: "receipts",
                    label: "Chứng từ",
                    children: (
                      <Table
                        rowKey="id"
                        dataSource={receipts}
                        columns={receiptColumns}
                        scroll={{ x: 760 }}
                        size="small"
                      />
                    ),
                  },
                ]}
              />
            </section>
            <aside className="cashier-box cashier-payment" ref={paymentArea}>
              <h3>
                <WalletOutlined /> Thông tin phiếu thu <kbd>F12</kbd>
              </h3>
              <PaymentPanel
                key={e.id}
                onBusyChange={setPaymentBusy}
                encounter={e}
                orders={pending}
                disabled={!editable || e.closed}
                onUpdated={onUpdated}
                onSummaryChange={setFinancial}
                onPay={async (values) => {
                  await api(`/encounters/${e.id}/payments`, "POST", values);
                  await onUpdated();
                }}
              />
            </aside>
          </div>
        </>
      )}
      <Drawer
        title="Danh sách phiếu thu"
        width="min(1000px,100vw)"
        open={receiptsOpen}
        onClose={() => setReceiptsOpen(false)}
      >
        <Input
          prefix={<SearchOutlined />}
          placeholder="Tìm số phiếu, tên người bệnh, mã hồ sơ"
          aria-label="Tìm phiếu thu"
          value={ledgerSearch}
          onChange={(ev) => setLedgerSearch(ev.target.value)}
        />
        <Table
          rowKey="id"
          dataSource={ledger}
          columns={[
            {
              title: "Người bệnh",
              render: (_: unknown, r: Receipt) =>
                d.encounters.find((v) => v.id === r.encounterId)?.patientName ||
                "—",
            },
            ...receiptColumns,
          ]}
          size="small"
          scroll={{ x: 850 }}
        />
      </Drawer>
      <Modal
        title={operation === "deposit" ? "Thu tạm ứng" : "Hoàn số dư tạm ứng"}
        open={!!operation}
        onCancel={() => !saving && setOperation(null)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText="Xác nhận lập phiếu"
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ method: "CASH" }}
          onFinish={saveOperation}
        >
          <p>
            {e?.patientName} · HS{e?.id}
          </p>
          {operation === "deposit" ? (
            <>
              <Form.Item
                name="amount"
                label="Số tiền tạm ứng"
                rules={[{ required: true, message: "Nhập số tiền" }]}
              >
                <InputNumber min={1} max={1000000000} precision={0} />
              </Form.Item>
              <Form.Item
                name="method"
                label="Phương thức"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: "CASH", label: "Tiền mặt" },
                    { value: "BANK", label: "Chuyển khoản đã đối chiếu" },
                  ]}
                />
              </Form.Item>
            </>
          ) : (
            <>
              <p>
                Hoàn toàn bộ số dư: <b>{money(balance)}</b>
              </p>
              <Form.Item
                name="reason"
                label="Lý do hoàn"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Nhập lý do hoàn",
                  },
                ]}
              >
                <Input.TextArea maxLength={500} />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}
