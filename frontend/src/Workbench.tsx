import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  Table,
  Tabs,
  Tag,
  Button,
  Space,
  Input,
  Select,
  Modal,
  Form,
  InputNumber,
  Descriptions,
  Row,
  Col,
  Statistic,
  Timeline,
  Alert,
  Typography,
  Empty,
  App,
} from "antd";
import { api, clinicalPdf } from "./api";
import { money, labels, catalog, pharmacyCatalog } from "./types";
import type { State, Encounter, Order } from "./types";
import { workspaces, screenLabels } from "./workspaces";
import type { Workspace } from "./workspaces";
import { ancillaryStep, searchText } from "./workflow-utils";
export type CareTask = {
  id: number;
  encounterId: number;
  type: string;
  quantity: number;
  status: string;
  note: string;
  approvalNote: string;
};
type Administration = {
  id: number;
  encounterId: number;
  prescriptionId: number;
  quantity: number;
  note: string;
  actor: string;
  createdAt: string;
};
type Field = {
  name: string;
  label: string;
  type?: "number" | "text" | "textarea" | "select";
  options?: { value: number | string; label: string }[];
  required?: boolean;
  initial?: unknown;
  max?: number;
};
const fmt = (t: string) => (t ? new Date(t).toLocaleString("vi-VN") : "—"),
  status = (s: string) => (
    <Tag
      color={
        ["COMPLETED", "CLOSED", "SENT", "DISPENSED", "RECEIVED"].includes(s)
          ? "green"
          : ["PENDING", "REQUESTED", "ORDERED", "WAITING"].includes(s)
            ? "gold"
            : "blue"
      }
    >
      {labels[s] || s}
    </Tag>
  );
export default function Workbench({
  workspace,
  page,
  data: d,
  tasks,
  onOpen,
  onNavigate,
  onSaved,
  onAdvanceOrder,
}: {
  workspace: Workspace;
  page: string;
  data: State;
  tasks: CareTask[];
  onOpen: (id: number, tab?: string) => void;
  onNavigate: (page: string) => void;
  onSaved: () => Promise<void>;
  onAdvanceOrder?: (order: Order) => void;
}) {
  const { message } = App.useApp(),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("ALL"),
    [dialog, setDialog] = useState<{
      title: string;
      path: string;
      fields: Field[];
    } | null>(null),
    [busy, setBusy] = useState(false),
    [form] = Form.useForm();
  useEffect(() => {
    if (!dialog) return;
    form.resetFields();
    form.setFieldsValue(
      Object.fromEntries(dialog.fields.map((f) => [f.name, f.initial])),
    );
  }, [dialog, form]);
  const nursing = useQuery({
    queryKey: ["administrations"],
    queryFn: () => api<Administration[]>("/nursing/administrations"),
    enabled: page === "medications",
    refetchInterval: 60000,
  });
  const system = useQuery({
    queryKey: ["system"],
    queryFn: () => api<Record<string, unknown>>("/admin/system"),
    enabled: page === "system",
    refetchInterval: 60000,
  });
  const active = d.encounters.filter((v) => !v.closed),
    name = (id: number) =>
      d.encounters.find((v) => v.id === id)?.patientName || "#" + id;
  const open = (title: string, path: string, fields: Field[] = []) => {
    setDialog({ title, path, fields });
  };
  async function action(path: string, body: unknown = {}) {
    try {
      await api(path, "POST", body);
      await onSaved();
      if (page === "medications") await nursing.refetch();
      message.success("Đã lưu thao tác");
    } catch (e) {
      message.error((e as Error).message);
    }
  }
  const filtered = <T extends object>(rows: T[]) =>
    rows.filter(
      (row) =>
        (filter === "ALL" || ("status" in row && row.status === filter)) &&
        searchText(JSON.stringify(row)).includes(searchText(search)),
    );
  const toolbar = (statuses: string[] = []) => (
    <Space wrap className="work-toolbar">
      <Input.Search
        aria-label="Tìm trong danh sách"
        placeholder="Tìm trong danh sách…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {statuses.length > 0 && (
        <Select
          aria-label="Lọc trạng thái"
          value={filter}
          style={{ minWidth: 180 }}
          onChange={setFilter}
          options={["ALL", ...statuses].map((value) => ({
            value,
            label:
              value === "ALL" ? "Tất cả trạng thái" : labels[value] || value,
          }))}
        />
      )}
    </Space>
  );
  function encounters(rows: Encounter[], tab = "exam") {
    return (
      <Table
        rowKey="id"
        scroll={{ x: "max-content" }}
        dataSource={filtered(rows)}
        columns={[
          {
            title: "Người bệnh",
            render: (_, v) => (
              <>
                <b>{v.patientName}</b>
                <div className="sub">
                  NB{v.patientId} · Đợt #{v.id}
                </div>
              </>
            ),
          },
          {
            title: "Phòng / khoa / giường",
            render: (_, v) => (
              <>
                {v.room}
                <div className="sub">
                  {v.department} {v.bed}
                </div>
              </>
            ),
          },
          { title: "Chẩn đoán", dataIndex: "diagnosis" },
          { title: "Trạng thái", render: (_, v) => status(v.status) },
          {
            title: "",
            render: (_, v) => (
              <Button onClick={() => onOpen(v.id, tab)}>Mở hồ sơ</Button>
            ),
          },
        ]}
        pagination={{ pageSize: 8 }}
      />
    );
  }
  const relevantCare = tasks.filter((t) =>
    workspace === "technician"
      ? ["BLOOD", "BLOOD_RETURN"].includes(t.type)
      : workspace === "pharmacist"
        ? t.type === "DRUG_RETURN"
        : true,
  );
  const pendingOrders = d.orders.filter(
    (o) => o.kind !== "EXAM" && !["COMPLETED", "CANCELLED"].includes(o.status),
  );
  function home() {
    let metrics: [string, number | string][];
    switch (workspace) {
      case "cashier":
        metrics = [
          [
            "Chi phí chưa thu",
            d.orders.filter((o) => !o.receiptId && o.status !== "CANCELLED")
              .length,
          ],
          [
            "Yêu cầu hoàn chờ duyệt",
            d.refunds.filter((r) => r.status === "PENDING").length,
          ],
          [
            "Số dư tạm ứng",
            money(active.reduce((s, v) => s + v.depositBalance, 0)),
          ],
        ];
        break;
      case "nurse":
        metrics = [
          [
            "Chờ nhận bệnh",
            active.filter((v) => v.status === "ADMISSION_READY").length,
          ],
          ["Đang điều trị tại khoa", active.filter((v) => v.bed).length],
          [
            "Phiếu chờ xác nhận nhận",
            tasks.filter((t) => t.status === "ISSUED").length,
          ],
        ];
        break;
      case "technician":
        metrics = [
          [
            "Chờ tiếp nhận",
            pendingOrders.filter((o) => o.status === "ORDERED").length,
          ],
          [
            "Đang thực hiện",
            pendingOrders.filter((o) => o.status === "PROCESSING").length,
          ],
          [
            "Kết quả đã trả",
            d.orders.filter(
              (o) => o.kind !== "EXAM" && o.status === "COMPLETED",
            ).length,
          ],
        ];
        break;
      case "pharmacist":
        metrics = [
          [
            "Đơn chờ cấp",
            d.prescriptions.filter((r) => r.status === "PENDING").length,
          ],
          [
            "Phiếu kho chờ duyệt",
            d.transfers.filter((t) => t.status === "PENDING").length,
          ],
          [
            "Trả thuốc chờ nhận",
            relevantCare.filter((t) => t.status === "REQUESTED").length,
          ],
        ];
        break;
      case "reception":
        metrics = [
          ["Chờ khám", active.filter((v) => v.status === "WAITING").length],
          [
            "Lịch hẹn chờ tiếp đón",
            d.appointments.filter((a) => a.status === "BOOKED").length,
          ],
          ["Hồ sơ người bệnh", d.patients.length],
        ];
        break;
      default:
        metrics = [
          [
            "Chờ khám / đang gọi",
            active.filter((v) => ["WAITING", "CALLED"].includes(v.status))
              .length,
          ],
          [
            "Kết quả CLS đã trả",
            d.orders.filter(
              (o) => o.kind !== "EXAM" && o.status === "COMPLETED",
            ).length,
          ],
          ["Đợt đã khám", active.filter((v) => v.status === "EXAMINED").length],
        ];
    }
    return (
      <>
        <div className={"role-hero " + workspace}>
          <Tag color="cyan">{workspaces[workspace].title}</Tag>
          <Typography.Title level={2}>
            {workspaces[workspace].subtitle}
          </Typography.Title>
          <p>
            Danh sách công việc theo điểm nhận và bàn giao trong quy trình HIS.
          </p>
        </div>
        <Row gutter={[16, 16]} className="section">
          {metrics.map(([title, value]) => (
            <Col xs={24} md={8} key={title}>
              <Card>
                <Statistic title={title} value={value} />
              </Card>
            </Col>
          ))}
        </Row>
        <div className="role-actions">
          {workspaces[workspace].tasks.map(([key, label]) => (
            <Button
              key={label}
              type="primary"
              size="large"
              onClick={() => onNavigate(key)}
            >
              {label} →
            </Button>
          ))}
        </div>
        <Card className="section" title="Việc cần xử lý">
          {["pharmacist"].includes(workspace)
            ? careTable(relevantCare.filter((t) => t.status !== "COMPLETED"))
            : workspace === "technician"
              ? orderTable(pendingOrders)
              : encounters(
                  workspace === "nurse"
                    ? active.filter(
                        (v) => v.bed || v.status === "ADMISSION_READY",
                      )
                    : workspace === "cashier"
                      ? active.filter((v) =>
                          d.orders.some(
                            (o) =>
                              o.encounterId === v.id &&
                              !o.receiptId &&
                              o.status !== "CANCELLED",
                          ),
                        )
                      : active,
                  workspace === "cashier"
                    ? "billing"
                    : workspace === "reception" || workspace === "nurse"
                      ? "inpatient"
                      : "exam",
                )}
        </Card>
      </>
    );
  }
  function orderTable(rows: Order[]) {
    const query = searchText(search);
    const matching = rows
      .map((order) => ({ order, step: ancillaryStep(d, order) }))
      .filter(({ order }) => {
        const visit = d.encounters.find((v) => v.id === order.encounterId);
        const patientCode = `NB${String(visit?.patientId ?? "").padStart(5, "0")}`;
        const visitCode = `HS${String(order.encounterId).padStart(6, "0")}`;
        return (
          (filter === "ALL" || order.status === filter) &&
          searchText(
            `${visit?.patientName || ""} ${patientCode} ${visitCode} ${order.encounterId} ${order.name} ${order.id}`,
          ).includes(query)
        );
      })
      .sort(
        (a, b) =>
          Number(Boolean(a.step?.blocked)) - Number(Boolean(b.step?.blocked)),
      );
    return (
      <Table
        rowKey={({ order }) => order.id}
        scroll={{ x: "max-content" }}
        dataSource={matching}
        columns={[
          {
            title: "Người bệnh / đợt khám",
            render: (_, { order }) => (
              <>
                <b>{name(order.encounterId)}</b>
                <div className="sub">Đợt #{order.encounterId}</div>
              </>
            ),
          },
          { title: "Dịch vụ", render: (_, { order }) => order.name },
          {
            title: "Trạng thái",
            render: (_, { order }) => status(order.status),
          },
          {
            title: "Điều kiện thực hiện",
            render: (_, { order, step }) => (
              <Space direction="vertical" size={2}>
                {order.receiptId && (
                  <Tag color="green">
                    Đã quyết toán · Phiếu #{order.receiptId}
                  </Tag>
                )}
                {step?.blocked ? (
                  <Tag color="gold">{step.blocked}</Tag>
                ) : (
                  step && (
                    <Tag color="blue">
                      {order.receiptId
                        ? "Sẵn sàng"
                        : "Nội trú · Quyết toán sau"}
                    </Tag>
                  )
                )}
              </Space>
            ),
          },
          { title: "Kết quả", render: (_, { order }) => order.resultText },
          {
            title: "Thao tác",
            render: (_, { order, step }) => (
              <Space wrap>
                {step && onAdvanceOrder && (
                  <Button
                    type="primary"
                    disabled={!!step.blocked}
                    onClick={() => onAdvanceOrder(order)}
                  >
                    {step.action}
                  </Button>
                )}
                <Button onClick={() => onOpen(order.encounterId, "orders")}>
                  Hồ sơ
                </Button>
              </Space>
            ),
          },
        ]}
      />
    );
  }
  function careTable(rows: CareTask[]) {
    const canApprove = (t: CareTask) =>
      workspace === "admin" ||
      (t.type === "MEAL"
        ? workspace === "nurse"
        : t.type === "DRUG_RETURN"
          ? workspace === "pharmacist"
          : workspace === "technician");

    return (
      <Table
        rowKey="id"
        scroll={{ x: "max-content" }}
        dataSource={filtered(rows)}
        columns={[
          {
            title: "Phiếu / NB",
            render: (_, t) => (
              <>
                #{t.id} · {name(t.encounterId)}
                <div className="sub">
                  {d.encounters.find((v) => v.id === t.encounterId)?.department}
                </div>
              </>
            ),
          },
          {
            title: "Loại",
            render: (_, t) =>
              ({
                MEAL: "Suất ăn",
                BLOOD: "Lĩnh máu",
                BLOOD_RETURN: "Trả máu",
                DRUG_RETURN: "Trả thuốc",
              })[t.type],
          },
          { title: "Số lượng", dataIndex: "quantity" },
          { title: "Yêu cầu", dataIndex: "note" },
          { title: "Kết quả duyệt", dataIndex: "approvalNote" },
          { title: "Trạng thái", render: (_, t) => status(t.status) },
          {
            title: "",
            render: (_, t) => (
              <Space>
                {t.status === "REQUESTED" && canApprove(t) && (
                  <Button
                    type="primary"
                    onClick={() =>
                      open(
                        "Kiểm tra & duyệt phiếu #" + t.id,
                        "/care-tasks/" + t.id + "/advance",
                        [
                          {
                            name: "approvalNote",
                            label:
                              t.type === "BLOOD"
                                ? "Kiểm tra hòa hợp mô phỏng"
                                : "Kết quả kiểm tra / xác nhận",
                            type: "textarea",
                            required: true,
                          },
                        ],
                      )
                    }
                  >
                    Kiểm tra / duyệt
                  </Button>
                )}
                {t.status === "APPROVED" && canApprove(t) && (
                  <Button
                    type="primary"
                    onClick={() => action("/care-tasks/" + t.id + "/advance")}
                  >
                    Xác nhận cấp
                  </Button>
                )}
                {t.status === "ISSUED" &&
                  ["nurse", "admin"].includes(workspace) && (
                    <Button
                      type="primary"
                      onClick={() => action("/care-tasks/" + t.id + "/advance")}
                    >
                      Đã nhận / sử dụng
                    </Button>
                  )}
              </Space>
            ),
          },
        ]}
      />
    );
  }
  let body: React.ReactNode;
  if (page === "overview") body = home();
  else if (["wardrounds", "care"].includes(page))
    body = (
      <>
        <Alert
          showIcon
          message={
            page === "care"
              ? "Ghi nhận chăm sóc, sinh hiệu và nhận bàn giao tại khoa."
              : "Bệnh án, y lệnh thuốc và dịch vụ theo từng người bệnh nội trú."
          }
        />
        {toolbar()}
        <div className="ward-cards">
          {filtered(active.filter((v) => v.bed)).map((v) => (
            <Card
              key={v.id}
              title={
                <>
                  <b>{v.patientName}</b>
                  <Tag className="ward-bed">{v.bed}</Tag>
                </>
              }
              extra={
                <Button
                  onClick={() =>
                    onOpen(v.id, page === "care" ? "inpatient" : "exam")
                  }
                >
                  Bệnh án
                </Button>
              }
            >
              <Descriptions
                size="small"
                column={2}
                items={[
                  {
                    key: "diagnosis",
                    label: "Chẩn đoán",
                    children: v.diagnosis || "Chưa ghi nhận",
                  },
                  { key: "ward", label: "Khoa", children: v.department },
                  {
                    key: "vitals",
                    label: "Sinh hiệu",
                    children: v.vitals || "Chưa ghi nhận",
                  },
                  {
                    key: "order",
                    label: "CLS chờ kết quả",
                    children: pendingOrders.filter(
                      (o) => o.encounterId === v.id,
                    ).length,
                  },
                ]}
              />
              <p className="progress-excerpt">
                {v.progress?.split("\n")[0] ||
                  "Chưa có diễn biến được ghi nhận."}
              </p>
              <Space wrap>
                <Button
                  type="primary"
                  onClick={() =>
                    open(
                      page === "care"
                        ? "Ghi chăm sóc / sinh hiệu"
                        : "Ghi diễn biến điều trị",
                      "/encounters/" + v.id + "/progress",
                      [
                        {
                          name: "text",
                          label:
                            page === "care"
                              ? "Sinh hiệu, theo dõi và chăm sóc"
                              : "Diễn biến, đánh giá và kế hoạch",
                          type: "textarea",
                          required: true,
                        },
                      ],
                    )
                  }
                >
                  Ghi {page === "care" ? "chăm sóc" : "diễn biến"}
                </Button>
                {page === "wardrounds" && (
                  <>
                    <Button onClick={() => onOpen(v.id, "orders")}>
                      Chỉ định DVKT
                    </Button>
                    <Button onClick={() => onOpen(v.id, "prescriptions")}>
                      Y lệnh thuốc
                    </Button>
                  </>
                )}
                <Button
                  onClick={() =>
                    clinicalPdf("encounters", v.id).catch((e) =>
                      message.error(e.message),
                    )
                  }
                >
                  Phiếu PDF
                </Button>
              </Space>
            </Card>
          ))}
        </div>
        {active.filter((v) => v.bed).length === 0 && (
          <Empty description="Chưa có NB nội trú tại khoa" />
        )}
      </>
    );
  else if (page === "discharges")
    body = (
      <>
        <Alert
          showIcon
          message="Hoàn tất dịch vụ, thuốc, phiếu chăm sóc, viện phí và trả thẻ trước kết thúc đợt."
        />
        {toolbar(["INPATIENT", "CLOSED"])}
        <Card title="Danh sách tổng kết / ra viện">
          {encounters(
            d.encounters.filter((v) => v.admissionFile),
            "exam",
          )}
        </Card>
      </>
    );
  else if (page === "followups")
    body = (
      <>
        {toolbar()}
        <Card title="Hẹn khám, chuyển tuyến và xử trí">
          <Table
            rowKey="id"
            scroll={{ x: "max-content" }}
            dataSource={filtered(
              d.encounters.filter(
                (v) =>
                  v.followup ||
                  [
                    "REFER",
                    "TRANSFER_ROOM",
                    "OUTPATIENT",
                    "NO_SHOW",
                    "ADMIT",
                  ].includes(v.disposition),
              ),
            )}
            columns={[
              { title: "NB", dataIndex: "patientName" },
              { title: "Kết luận", dataIndex: "diagnosis" },
              {
                title: "Hướng xử trí",
                render: (_, v) => labels[v.disposition],
              },
              { title: "Hẹn khám / hướng điều trị", dataIndex: "followup" },
              {
                title: "",
                render: (_, v) => (
                  <Button onClick={() => onOpen(v.id)}>Xem bệnh án</Button>
                ),
              },
            ]}
          />
        </Card>
      </>
    );
  else if (["samples", "ancillary", "results"].includes(page))
    body = (
      <>
        {toolbar(
          page === "results"
            ? ["COMPLETED"]
            : page === "samples"
              ? ["ORDERED", "SAMPLED", "PROCESSING"]
              : ["ORDERED", "SAMPLED", "PROCESSING", "COMPLETED"],
        )}
        <Card title={screenLabels[page] || "Danh sách chỉ định cận lâm sàng"}>
          <Tabs
            items={(page === "samples"
              ? ["LAB"]
              : page === "ancillary"
                ? ["ALL", "LAB", "IMAGING", "PROCEDURE"]
                : ["LAB", "IMAGING", "PROCEDURE"]
            ).map((kind) => ({
              key: kind,
              label: {
                ALL: "Tất cả dịch vụ",
                LAB: "Xét nghiệm",
                IMAGING: "CĐHA",
                PROCEDURE: "Thủ thuật",
              }[kind],
              children: orderTable(
                d.orders.filter(
                  (o) =>
                    (kind === "ALL" ? o.kind !== "EXAM" : o.kind === kind) &&
                    (page === "results"
                      ? o.status === "COMPLETED"
                      : page === "samples"
                        ? !["COMPLETED", "CANCELLED"].includes(o.status)
                        : o.status !== "CANCELLED"),
                ),
              ),
            }))}
          />
        </Card>
      </>
    );
  else if (page === "advances")
    body = (
      <>
        {toolbar()}
        <Row gutter={16} className="section">
          <Col span={12}>
            <Card>
              <Statistic
                title="Số dư tạm ứng đang giữ"
                value={money(active.reduce((s, v) => s + v.depositBalance, 0))}
              />
            </Card>
          </Col>
          <Col span={12}>
            <Card>
              <Statistic
                title="Số phiếu thu tạm ứng"
                value={d.receipts.filter((r) => r.type === "DEPOSIT").length}
              />
            </Card>
          </Col>
        </Row>
        <Card title="Tạm ứng theo người bệnh">
          <Table
            rowKey="id"
            scroll={{ x: "max-content" }}
            dataSource={filtered(active)}
            columns={[
              { title: "Người bệnh", dataIndex: "patientName" },
              { title: "Đợt", dataIndex: "id" },
              {
                title: "Số dư",
                render: (_, v) => <b>{money(v.depositBalance)}</b>,
              },
              {
                title: "",
                render: (_, v) => (
                  <Space>
                    <Button
                      type="primary"
                      onClick={() =>
                        open(
                          "Thu tạm ứng",
                          "/encounters/" + v.id + "/deposits",
                          [
                            {
                              name: "amount",
                              label: "Số tiền (đồng)",
                              type: "number",
                              required: true,
                            },
                            {
                              name: "method",
                              label: "Phương thức",
                              type: "select",
                              options: [
                                { value: "CASH", label: "Tiền mặt" },
                                { value: "BANK", label: "Chuyển khoản" },
                              ],
                              initial: "CASH",
                              required: true,
                            },
                          ],
                        )
                      }
                    >
                      Thu tạm ứng
                    </Button>
                    <Button
                      disabled={!v.depositBalance}
                      onClick={() =>
                        open(
                          "Hoàn số dư tạm ứng",
                          "/encounters/" + v.id + "/deposit-refund",
                          [
                            {
                              name: "reason",
                              label: "Lý do hoàn",
                              required: true,
                            },
                          ],
                        )
                      }
                    >
                      Hoàn số dư
                    </Button>
                    <Button onClick={() => onOpen(v.id, "billing")}>
                      Quyết toán
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        </Card>
        <Card className="section" title="Sổ tạm ứng / hoàn tạm ứng">
          <Table
            rowKey="id"
            scroll={{ x: "max-content" }}
            dataSource={filtered(
              d.receipts.filter((r) =>
                ["DEPOSIT", "DEPOSIT_REFUND"].includes(r.type),
              ),
            )}
            columns={[
              { title: "Phiếu", dataIndex: "id" },
              { title: "NB", render: (_, r) => name(r.encounterId) },
              { title: "Thời gian", render: (_, r) => fmt(r.createdAt) },
              { title: "Loại", render: (_, r) => labels[r.type] },
              { title: "Số tiền", render: (_, r) => money(r.amount) },
              { title: "Lý do", dataIndex: "reason" },
            ]}
          />
        </Card>
      </>
    );
  else if (page === "refunds")
    body = (
      <>
        {toolbar(["PENDING", "APPROVED"])}
        <Card title="Yêu cầu hoàn dịch vụ">
          <Table
            rowKey="id"
            scroll={{ x: "max-content" }}
            dataSource={filtered(d.refunds)}
            columns={[
              { title: "Mã YC", dataIndex: "id" },
              { title: "NB", render: (_, r) => name(r.encounterId) },
              {
                title: "Dịch vụ",
                render: (_, r) =>
                  d.orders.find((o) => o.id === r.orderId)?.name,
              },
              { title: "Lý do", dataIndex: "reason" },
              { title: "Số tiền NB đã trả", render: (_, r) => money(r.amount) },
              { title: "Trạng thái", render: (_, r) => status(r.status) },
              {
                title: "",
                render: (_, r) => (
                  <Space>
                    <Button onClick={() => onOpen(r.encounterId, "billing")}>
                      Hồ sơ thanh toán
                    </Button>
                    {r.status === "PENDING" && (
                      <Button
                        type="primary"
                        onClick={() =>
                          Modal.confirm({
                            title: "Duyệt hoàn " + money(r.amount) + "?",
                            content:
                              "Tạo phiếu chi và hủy dịch vụ chưa thực hiện.",
                            onOk: () => action("/refunds/" + r.id + "/approve"),
                          })
                        }
                      >
                        Duyệt hoàn
                      </Button>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        </Card>
      </>
    );
  else if (page === "reconciliation")
    body = (
      <>
        <Card title="Đối chiếu theo phương thức">
          <Table
            rowKey="method"
            pagination={false}
            dataSource={["CASH", "MOMO", "VNPAY", "BANK"].map((method) => {
              const rows = d.receipts.filter((r) => r.method === method);
              return {
                method,
                receipts: rows.length,
                income: rows
                  .filter((r) => r.amount > 0)
                  .reduce((s, r) => s + r.amount, 0),
                refund: -rows
                  .filter((r) => r.amount < 0)
                  .reduce((s, r) => s + r.amount, 0),
                net: rows.reduce((s, r) => s + r.amount, 0),
              };
            })}
            columns={[
              { title: "Phương thức", render: (_, r) => labels[r.method] },
              { title: "Số chứng từ", dataIndex: "receipts" },
              { title: "Tiền thu", render: (_, r) => money(r.income) },
              { title: "Tiền hoàn", render: (_, r) => money(r.refund) },
              { title: "Thuần", render: (_, r) => <b>{money(r.net)}</b> },
            ]}
          />
        </Card>
        <Alert
          className="section"
          showIcon
          message="Đối chiếu toàn bộ chứng từ demo; chưa có ca thu ngân, khóa sổ hoặc kết nối đối soát ngân hàng."
        />
        <Button onClick={() => onNavigate("reports")}>
          Mở sổ chứng từ chi tiết
        </Button>
      </>
    );
  else if (["handoffs", "archive"].includes(page))
    body = (
      <>
        {toolbar()}
        <Card title={screenLabels[page]}>
          <Tabs
            items={(page === "handoffs"
              ? [
                  ["pending", "Chờ lập BA"],
                  ["ready", "Đã lập / chờ nhận bệnh"],
                ]
              : [
                  ["pending", "Chờ lưu trữ"],
                  ["done", "Đã lưu trữ"],
                ]
            ).map(([key, label]) => ({
              key,
              label,
              children: (
                <Table
                  rowKey="id"
                  scroll={{ x: "max-content" }}
                  dataSource={filtered(
                    d.encounters.filter((v) =>
                      page === "handoffs"
                        ? key === "pending"
                          ? v.status === "ADMISSION_ORDERED"
                          : v.status === "ADMISSION_READY"
                        : v.closed &&
                          (key === "done" ? v.archived : !v.archived),
                    ),
                  )}
                  columns={[
                    {
                      title: "NB / đợt",
                      render: (_, v) => (
                        <>
                          {v.patientName}
                          <div className="sub">#{v.id}</div>
                        </>
                      ),
                    },
                    {
                      title: "Chẩn đoán / kết quả",
                      render: (_, v) => (
                        <>
                          {v.diagnosis}
                          <div className="sub">{v.outcome}</div>
                        </>
                      ),
                    },
                    { title: "Trạng thái", render: (_, v) => status(v.status) },
                    {
                      title: "Thẻ BHYT",
                      render: (_, v) =>
                        v.cardHeld ? "Đang giữ" : "Không giữ / đã trả",
                    },
                    {
                      title: "",
                      render: (_, v) => (
                        <Space>
                          <Button onClick={() => onOpen(v.id, "inpatient")}>
                            Kiểm tra hồ sơ
                          </Button>
                          {page === "handoffs" && key === "pending" && (
                            <Button
                              type="primary"
                              onClick={() =>
                                action(
                                  "/encounters/" + v.id + "/admission-file",
                                )
                              }
                            >
                              Lập bệnh án nhập viện
                            </Button>
                          )}
                          {page === "archive" && !v.archived && (
                            <Button
                              type="primary"
                              onClick={() =>
                                action("/encounters/" + v.id + "/archive")
                              }
                            >
                              Xác nhận lưu trữ
                            </Button>
                          )}
                          <Button
                            onClick={() =>
                              clinicalPdf("encounters", v.id).catch((e) =>
                                message.error(e.message),
                              )
                            }
                          >
                            Tóm tắt PDF
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            }))}
          />
        </Card>
      </>
    );
  else if (
    ["returns", "bloodrequests", "bloodreturns", "meals"].includes(page)
  ) {
    const type =
        page === "returns"
          ? "DRUG_RETURN"
          : page === "bloodrequests"
            ? "BLOOD"
            : page === "bloodreturns"
              ? "BLOOD_RETURN"
              : "MEAL",
      rows = tasks.filter((t) => t.type === type);
    body = (
      <>
        {toolbar(["REQUESTED", "APPROVED", "ISSUED", "COMPLETED"])}
        <Row gutter={16} className="section">
          {[
            ["Chờ duyệt", rows.filter((t) => t.status === "REQUESTED").length],
            ["Chờ cấp", rows.filter((t) => t.status === "APPROVED").length],
            ["Tổng số lượng", rows.reduce((s, t) => s + t.quantity, 0)],
          ].map(([title, value]) => (
            <Col xs={24} md={8} key={title}>
              <Card>
                <Statistic title={title} value={value} />
              </Card>
            </Col>
          ))}
        </Row>
        {page === "bloodrequests" && (
          <Alert
            type="warning"
            className="section"
            showIcon
            message="Kiểm tra hòa hợp là dữ liệu mô phỏng; chưa quản lý túi máu, lô máu hay đối chiếu người bệnh tại giường."
          />
        )}
        <Card title={screenLabels[page]}>{careTable(rows)}</Card>
        {page === "meals" && (
          <Card className="section" title="Tổng hợp nhu cầu suất ăn theo khoa">
            <Table
              rowKey="department"
              pagination={false}
              dataSource={Array.from(
                new Set(
                  rows.map(
                    (t) =>
                      d.encounters.find((v) => v.id === t.encounterId)
                        ?.department || "Chưa phân khoa",
                  ),
                ),
              ).map((department) => ({
                department,
                total: rows
                  .filter(
                    (t) =>
                      (d.encounters.find((v) => v.id === t.encounterId)
                        ?.department || "Chưa phân khoa") === department,
                  )
                  .reduce((s, t) => s + t.quantity, 0),
              }))}
              columns={[
                { title: "Khoa", dataIndex: "department" },
                { title: "Số suất yêu cầu", dataIndex: "total" },
              ]}
            />
          </Card>
        )}
      </>
    );
  } else if (page === "medications")
    body = (
      <>
        <Alert
          showIcon
          type="warning"
          message="Ghi nhận dùng Thuốc mô phỏng A. Đây không phải hướng dẫn liều điều trị."
        />
        {toolbar()}
        <Card title="Thuốc đã cấp cho khoa">
          <Table
            rowKey="id"
            scroll={{ x: "max-content" }}
            dataSource={filtered(
              d.prescriptions.filter(
                (rx) =>
                  rx.status === "DISPENSED" &&
                  active.some((v) => v.id === rx.encounterId && v.bed),
              ),
            )}
            columns={[
              {
                title: "NB / giường",
                render: (_, r) => (
                  <>
                    {name(r.encounterId)}
                    <div className="sub">
                      {d.encounters.find((v) => v.id === r.encounterId)?.bed}
                    </div>
                  </>
                ),
              },
              {
                title: "Thuốc / đơn",
                render: (_, r) => (
                  <>
                    {r.name}
                    <div className="sub">Đơn #{r.id}</div>
                  </>
                ),
              },
              { title: "Đã cấp", dataIndex: "quantity" },
              {
                title: "Đã dùng",
                render: (_, r) =>
                  (nursing.data || [])
                    .filter((a) => a.prescriptionId === r.id)
                    .reduce((s, a) => s + a.quantity, 0),
              },
              {
                title: "Đề nghị trả",
                render: (_, r) =>
                  tasks
                    .filter(
                      (t) =>
                        t.type === "DRUG_RETURN" &&
                        (t as CareTask & { prescriptionId?: number })
                          .prescriptionId === r.id,
                    )
                    .reduce((s, t) => s + t.quantity, 0),
              },
              {
                title: "Còn lại",
                render: (_, r) => {
                  const used = (nursing.data || [])
                    .filter((a) => a.prescriptionId === r.id)
                    .reduce((s, a) => s + a.quantity, 0);
                  const returned = tasks
                    .filter(
                      (t) =>
                        t.type === "DRUG_RETURN" &&
                        (t as CareTask & { prescriptionId?: number })
                          .prescriptionId === r.id,
                    )
                    .reduce((s, t) => s + t.quantity, 0);
                  return Math.max(0, r.quantity - used - returned);
                },
              },
              {
                title: "",
                render: (_, r) => {
                  const used = (nursing.data || [])
                    .filter((a) => a.prescriptionId === r.id)
                    .reduce((s, a) => s + a.quantity, 0);
                  const returned = tasks
                    .filter(
                      (t) =>
                        t.type === "DRUG_RETURN" &&
                        (t as CareTask & { prescriptionId?: number })
                          .prescriptionId === r.id,
                    )
                    .reduce((s, t) => s + t.quantity, 0);
                  const remaining = Math.max(0, r.quantity - used - returned);
                  return (
                    <Button
                      type="primary"
                      disabled={remaining <= 0}
                      onClick={() =>
                        open(
                          "Ghi nhận dùng thuốc mô phỏng",
                          "/nursing/administrations",
                          [
                            {
                              name: "prescriptionId",
                              label: "Đơn thuốc",
                              type: "select",
                              initial: r.id,
                              options: [
                                { value: r.id, label: r.name + " #" + r.id },
                              ],
                              required: true,
                            },
                            {
                              name: "quantity",
                              label: `Số lượng đã dùng (tối đa ${remaining})`,
                              type: "number",
                              initial: Math.min(1, remaining),
                              max: remaining,
                              required: true,
                            },
                            {
                              name: "note",
                              label: "Ghi chú xác nhận thực hành",
                              type: "textarea",
                              required: true,
                            },
                          ],
                        )
                      }
                    >
                      {remaining > 0 ? "Xác nhận đã dùng" : "Đã dùng / trả hết"}
                    </Button>
                  );
                },
              },
            ]}
          />
        </Card>
        <Card className="section" title="Lịch sử thực hiện thuốc">
          {nursing.isError ? (
            <Alert type="error" message={(nursing.error as Error).message} />
          ) : (
            <Table
              rowKey="id"
              scroll={{ x: "max-content" }}
              dataSource={nursing.data || []}
              columns={[
                { title: "Thời gian", render: (_, a) => fmt(a.createdAt) },
                { title: "NB", render: (_, a) => name(a.encounterId) },
                { title: "Đơn", dataIndex: "prescriptionId" },
                { title: "Số lượng", dataIndex: "quantity" },
                { title: "Điều dưỡng", dataIndex: "actor" },
                { title: "Ghi chú", dataIndex: "note" },
              ]}
            />
          )}
        </Card>
      </>
    );
  else if (page === "catalogs")
    body = (
      <Card title="Danh mục dịch vụ kỹ thuật, thuốc & vật tư y tế (mô phỏng)">
        <Alert
          showIcon
          type="info"
          message="Danh mục phục vụ thực hành đồ án, áp dụng đồng bộ giữa bác sĩ chỉ định, cận lâm sàng, thu ngân và nhà thuốc."
        />
        <Tabs
          className="section"
          items={[
            {
              key: "services",
              label: `Dịch vụ kỹ thuật (${catalog.length})`,
              children: (
                <Table
                  rowKey="code"
                  scroll={{ x: "max-content" }}
                  dataSource={catalog}
                  columns={[
                    { title: "Mã", dataIndex: "code" },
                    {
                      title: "Nhóm",
                      render: (_, c) => (
                        <Tag color="blue">{labels[c.kind] || c.kind}</Tag>
                      ),
                    },
                    { title: "Tên dịch vụ", dataIndex: "name" },
                    { title: "Giá DV", render: (_, c) => money(c.price) },
                    {
                      title: "Trần BHYT demo",
                      render: (_, c) => money(c.covered),
                    },
                  ]}
                />
              ),
            },
            {
              key: "pharmacy",
              label: `Thuốc & Vật tư y tế (${pharmacyCatalog.length})`,
              children: (
                <Table
                  rowKey="code"
                  scroll={{ x: "max-content" }}
                  dataSource={pharmacyCatalog}
                  columns={[
                    { title: "Mã", dataIndex: "code" },
                    {
                      title: "Phân loại",
                      render: (_, c) => (
                        <Tag color={c.category === "SUPPLY" ? "purple" : "cyan"}>
                          {labels[c.category] || c.category}
                        </Tag>
                      ),
                    },
                    { title: "Tên thuốc / vật tư", dataIndex: "name" },
                    { title: "Đơn vị tính", dataIndex: "unit" },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>
    );
  else if (page === "permissions")
    body = (
      <Card title="Không gian và quyền theo vai trò">
        <Table
          rowKey="role"
          scroll={{ x: "max-content" }}
          dataSource={[
            ...Object.entries(workspaces).map(([role, w]) => ({
              role,
              title: w.title,
              description: w.subtitle,
              menus: [...w.menus],
            })),
            {
              role: "patient",
              title: "Người bệnh",
              description: "Lịch hẹn và dữ liệu của chính mình",
              menus: ["client"],
            },
          ]}
          columns={[
            { title: "Tài khoản / role", dataIndex: "role" },
            { title: "Vai trò", dataIndex: "title" },
            { title: "Trách nhiệm", dataIndex: "description" },
            {
              title: "Màn hình",
              render: (_, w) => (
                <Space wrap>
                  {w.menus.map((m) => (
                    <Tag key={m}>
                      {screenLabels[m] ||
                        {
                          client: "Cổng người bệnh",
                          overview: "Tổng quan",
                          clinical: "Khám bệnh",
                          ancillary: "CLS",
                          inpatient: "Giường/nội trú",
                          reception: "Tiếp đón",
                          appointments: "Lịch hẹn",
                          cashier: "Thu ngân",
                          stock: "Kho",
                          pharmacy: "Cấp phát",
                          support: "Phiếu hỗ trợ",
                          reports: "Báo cáo",
                          audit: "Nhật ký",
                          guide: "Hướng dẫn",
                        }[m]}
                    </Tag>
                  ))}
                </Space>
              ),
            },
          ]}
        />
        <Alert
          type="info"
          message="Quản lý tài khoản SSO trong Keycloak. Danh sách này mô tả các vai trò đã triển khai, không thay đổi quyền đăng nhập."
        />
        <Button
          className="section"
          href={
            (
              import.meta.env.VITE_KEYCLOAK_URL || "http://localhost:8180"
            ).replace(/\/+$/, "") + "/admin/"
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          Mở quản trị Keycloak
        </Button>
      </Card>
    );
  else if (page === "system")
    body = (
      <Card title="Cấu hình vận hành hệ thống">
        {system.isError ? (
          <Alert type="error" message={(system.error as Error).message} />
        ) : (
          <Descriptions
            bordered
            column={{ xs: 1, md: 2 }}
            items={Object.entries(system.data || {}).map(([key, value]) => ({
              key,
              label:
                (
                  {
                    profiles: "Môi trường",
                    patients: "Số hồ sơ NB",
                    encounters: "Số đợt khám",
                    pendingEvents: "Sự kiện chưa gửi",
                    redisCache: "Cache Redis",
                    rabbitPublisher: "Gửi RabbitMQ",
                    sso: "SSO",
                    geminiConfigured: "Trợ lý Gemini",
                    grafanaConfigured: "Biểu đồ Grafana",
                    vnpayConfigured: "VNPay Sandbox",
                    momoConfigured: "MoMo Sandbox",
                    bhxhConnected: "Cổng giám định BHXH",
                    lisPacsConnected: "Liên thông LIS/PACS",
                    serverTime: "Giờ máy chủ",
                  } as Record<string, string>
                )[key] || key,
              children: Array.isArray(value)
                ? value.join(", ")
                : typeof value === "boolean"
                  ? value
                    ? "Đã bật / cấu hình"
                    : "Chưa kết nối"
                  : String(value),
            }))}
          />
        )}
        <p className="muted">
          Các trạng thái bật/tắt thể hiện cấu hình. Sự kiện tích hợp và lỗi gửi
          được kiểm tra trong Nhật ký & tích hợp.
        </p>
        <Space>
          <Button onClick={() => system.refetch()}>Làm mới</Button>
          <Button onClick={() => onNavigate("audit")}>
            Xem sự kiện tích hợp
          </Button>
        </Space>
      </Card>
    );
  else body = <Empty description="Chọn một màn hình nghiệp vụ" />;
  return (
    <>
      {body}
      <Modal
        open={!!dialog}
        title={dialog?.title}
        onCancel={() => setDialog(null)}
        confirmLoading={busy}
        okText="Lưu / xác nhận"
        onOk={() => form.submit()}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values) => {
            if (!dialog) return;
            setBusy(true);
            try {
              await api(dialog.path, "POST", values);
              await onSaved();
              if (page === "medications") await nursing.refetch();
              setDialog(null);
              message.success("Đã lưu thao tác");
            } catch (e) {
              message.error((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {dialog?.fields.map((f) => (
            <Form.Item
              key={f.name}
              name={f.name}
              label={f.label}
              rules={
                f.required
                  ? [{ required: true, message: "Vui lòng nhập " + f.label }]
                  : []
              }
            >
              {f.type === "number" ? (
                <InputNumber
                  min={1}
                  max={f.max}
                  precision={0}
                  style={{ width: "100%" }}
                />
              ) : f.type === "textarea" ? (
                <Input.TextArea rows={4} />
              ) : f.type === "select" ? (
                <Select options={f.options} />
              ) : (
                <Input />
              )}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </>
  );
}
