import { useEffect, useState } from "react";
import LedgerTable from "./LedgerTable";
import PatientPortal from "./PatientPortal";
import Workbench from "./Workbench";
import { ancillaryStep, searchText } from "./workflow-utils";
import WorkOverview from "./WorkOverview";
import ClinicalShell from "./ClinicalShell";
import GrafanaDashboard from "./GrafanaDashboard";
import HisAssistant from "./HisAssistant";
import ClinicalQueue from "./ClinicalQueue";
import CashierDesk from "./CashierDesk";
import LoginPanel from "./LoginPanel";
import PatientContext from "./PatientContext";
import PaymentPanel from "./PaymentPanel";
import PaymentReturn from "./PaymentReturn";
import ReceptionDesk from "./ReceptionDesk";
import QuickExam from "./QuickExam";
import QuickOrder from "./QuickOrder";
import VisitProgress from "./VisitProgress";
import {
  workspaces,
  screenLabels,
  retiredRoutes,
  rolesNormalized,
  defaultWorkspace,
  navigate,
} from "./workspaces";
import type { Workspace } from "./workspaces";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Layout,
  AutoComplete,
  Tooltip,
  Menu,
  Button,
  Table,
  Tag,
  Card,
  Statistic,
  Row,
  Col,
  Space,
  Typography,
  Input,
  Modal,
  Drawer,
  Form,
  InputNumber,
  Select,
  Switch,
  Tabs,
  Alert,
  Descriptions,
  Spin,
  App as AntApp,
  Empty,
} from "antd";
import {
  DashboardOutlined,
  TeamOutlined,
  MedicineBoxOutlined,
  ExperimentOutlined,
  WalletOutlined,
  ScheduleOutlined,
  ApartmentOutlined,
  DatabaseOutlined,
  BarChartOutlined,
  HistoryOutlined,
  LogoutOutlined,
  PlusOutlined,
  SearchOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  AppstoreOutlined,
  HeartOutlined,
  FileDoneOutlined,
  FolderOpenOutlined,
  SwapOutlined,
  BookOutlined,
  SolutionOutlined,
  AuditOutlined,
} from "@ant-design/icons";
import { api, clinicalPdf, useAuth, logoutSSO } from "./api";
import { money, labels, beds, pharmacyCatalog } from "./types";
import type { State, Encounter, Order, Receipt } from "./types";
import PatientCreateModal from "./components/PatientCreateModal";
import ReceiptPreviewModal from "./components/ReceiptPreviewModal";
import DischargeReadinessModal from "./components/DischargeReadinessModal";
import AuditAndOutboxView from "./components/AuditAndOutboxView";
import VisitNextStepBar from "./components/VisitNextStepBar";
import {
  PharmacyDispenseView,
  StockManagementView,
} from "./components/PharmacyDeskView";
const { Title } = Typography;
const rooms = ["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"];
const emptyState: State = {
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
const fmt = (s: string) => new Date(s).toLocaleString("vi-VN");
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
const options = (xs: string[]) =>
  xs.map((v) => ({ value: v, label: labels[v] || v }));
type Field = {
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
type Dialog = {
  title: string;
  fields: Field[];
  submit: (v: Record<string, any>) => Promise<unknown>;
};
function Login() {
  return <LoginPanel />;
}
function StaffApp({ workspace }: { workspace: Workspace }) {
  const workspaceInfo = workspaces[workspace];
  const auth = useAuth(),
    qc = useQueryClient(),
    { message, modal } = AntApp.useApp();
  const [page, setPage] = useState(
      (
        {
          reception: "reception",
          doctor: "clinical",
          cashier: "cashier",
          nurse: "care",
          technician: "ancillary",
          pharmacist: "pharmacy",
          admin: "overview",
        } as Record<Workspace, string>
      )[workspace],
    ),
    [q, setQ] = useState(""),
    [detail, setDetail] = useState<number | null>(null),
    [tab, setTab] = useState("exam"),
    [dialog, setDialog] = useState<Dialog | null>(null),
    [patientOpen, setPatientOpen] = useState(false),
    [saving, setSaving] = useState(false),
    [receipt, setReceipt] = useState<Receipt | null>(null),
    [closeTarget, setCloseTarget] = useState<Encounter | null>(null);
  const [globalSearch, setGlobalSearch] = useState("");
  const [examDirty, setExamDirty] = useState(false),
    [examSaving, setExamSaving] = useState(false);
  const [form] = Form.useForm();
  useEffect(() => {
    if (!dialog) return;
    form.resetFields();
    form.setFieldsValue(
      Object.fromEntries(dialog.fields.map((f) => [f.name, f.initial])),
    );
  }, [dialog, form]);
  const query = useQuery({
    queryKey: ["state", auth.username],
    queryFn: () => api<State>("/state"),
    enabled: !!auth.username,
    refetchInterval: 15000,
  });
  const taskQuery = useQuery({
    queryKey: ["care-tasks", auth.username],
    queryFn: () =>
      api<
        {
          id: number;
          encounterId: number;
          type: string;
          quantity: number;
          status: string;
          note: string;
          approvalNote: string;
        }[]
      >("/care-tasks"),
    enabled: !!auth.username,
    refetchInterval: 10000,
  });
  const tasks = taskQuery.data || [];
  const d = query.data || emptyState;
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["state"] }),
      qc.invalidateQueries({ queryKey: ["care-tasks"] }),
    ]);
  };
  useEffect(() => {
    if (!auth.authorization) return;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    async function stream() {
      try {
        const r = await fetch("/api/events/stream", {
          headers: { Authorization: auth.authorization },
          signal: controller.signal,
        });
        if (!r.ok) return;
        const reader = r.body!.getReader(),
          decoder = new TextDecoder();
        let buffer = "";
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";
          if (events.some((s) => s.includes("event:changed"))) refresh();
        }
      } catch {}
      if (!controller.signal.aborted) retry = setTimeout(stream, 3000);
    }
    stream();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, [auth.authorization]);
  if (!auth.username) return <Login />;
  const can = (...roles: string[]) =>
    auth.roles.some(
      (r) =>
        r === "ROLE_ADMIN" ||
        r === "admin" ||
        roles.some((role) => r === "ROLE_" + role || r.toUpperCase() === role),
    );
  function closeRecord() {
    if (examSaving) return;
    if (examDirty) {
      modal.confirm({
        title: "Bệnh án có nội dung chưa lưu",
        content: "Chọn tiếp tục nhập để giữ nội dung đang viết.",
        okText: "Bỏ thay đổi và đóng",
        cancelText: "Tiếp tục nhập",
        onOk: () => {
          setExamDirty(false);
          setDetail(null);
        },
      });
    } else setDetail(null);
  }
  async function act(path: string, body: unknown = {}, method = "POST") {
    try {
      await api(path, method, body);
      await refresh();
      message.success("Đã lưu thao tác");
      return true;
    } catch (e) {
      message.error((e as Error).message);
      return false;
    }
  }
  function open(t: string, fields: Field[], submit: Dialog["submit"]) {
    setDialog({ title: t, fields, submit });
  }
  function command(t: string, path: string, fields: Field[] = []) {
    open(t, fields, async (v) => {
      await api(path, "POST", v);
      await refresh();
    });
  }
  const reason: Field = { name: "reason", label: "Lý do", required: true };
  const e = d.encounters.find((v) => v.id === detail),
    orders = d.orders.filter((o) => o.encounterId === detail),
    pending = orders.filter((o) => !o.receiptId && o.status !== "CANCELLED"),
    active = d.encounters.filter((e) => !e.closed);
  const name = (id: number) =>
    d.encounters.find((e) => e.id === id)?.patientName || "#" + id;
  const openDetail = (id: number, requestedTab?: string) => {
    const fallback =
      workspace === "cashier"
        ? "billing"
        : workspace === "reception" || workspace === "nurse"
          ? "inpatient"
          : workspace === "technician"
            ? "orders"
            : workspace === "pharmacist"
              ? "prescriptions"
              : "exam";
    setDetail(id);
    setTab(requestedTab || fallback);
  };
  const action = (label: string, fn: () => void, disabled = false) => (
    <Button size="small" disabled={disabled} onClick={fn}>
      {label}
    </Button>
  );
  function reception() {
    command("Tiếp nhận & phân phòng", "/encounters", [
      {
        name: "patientId",
        label: "Người bệnh",
        type: "select",
        options: d.patients.map((p) => ({
          value: p.id,
          label: p.name + " · NB" + p.id,
        })),
        required: true,
      },
      {
        name: "payer",
        label: "Đối tượng",
        type: "select",
        options: options(["SELF", "BHYT"]),
        initial: "SELF",
        required: true,
      },
      {
        name: "insurancePercent",
        label: "Mức hưởng mô phỏng (%)",
        type: "select",
        options: [80, 95, 100].map((v) => ({ value: v, label: v + "%" })),
        initial: 80,
      },
      {
        name: "room",
        label: "Phòng khám",
        type: "select",
        options: options(rooms),
        initial: rooms[0],
        required: true,
      },
      {
        name: "priority",
        label: "Người bệnh ưu tiên",
        type: "switch",
        initial: false,
      },
    ]);
  }
  function visitTable(list: Encounter[]) {
    return (
      <Table
        rowKey="id"
        scroll={{ x: "max-content" }}
        dataSource={list.filter((v) =>
          searchText(v.patientName + " " + v.id + " " + v.patientId).includes(
            searchText(q),
          ),
        )}
        columns={[
          {
            title: "NGƯỜI BỆNH",
            render: (_, v) => (
              <>
                <b>{v.patientName}</b>
                <div className="sub">
                  NB{v.patientId} · Đợt #{v.id}{" "}
                  {v.priority && <Tag color="red">Ưu tiên</Tag>}
                </div>
              </>
            ),
          },
          {
            title: "PHÒNG / ĐỐI TƯỢNG",
            render: (_, v) => (
              <>
                {v.room}
                <div className="sub">
                  {tag(v.payer)}
                  {v.payer === "BHYT" && v.insurancePercent + "% demo"}
                </div>
              </>
            ),
          },
          { title: "TRẠNG THÁI", render: (_, v) => tag(v.status) },
          { title: "TIẾP NHẬN", render: (_, v) => fmt(v.createdAt) },
          {
            title: "",
            render: (_, v) => (
              <Space>
                {can("DOCTOR", "NURSE", "RECEPTION") &&
                  v.status === "WAITING" &&
                  action("Gọi số", () => act("/encounters/" + v.id + "/call"))}
                {action("Mở hồ sơ →", () =>
                  openDetail(v.id, page === "cashier" ? "billing" : "exam"),
                )}
              </Space>
            ),
          },
        ]}
        pagination={{ pageSize: 8 }}
      />
    );
  }
  const screenIcons: Record<string, React.ReactNode> = {
    wardrounds: <MedicineBoxOutlined />,
    discharges: <FileDoneOutlined />,
    followups: <ScheduleOutlined />,
    care: <HeartOutlined />,
    medications: <MedicineBoxOutlined />,
    samples: <ExperimentOutlined />,
    results: <FileDoneOutlined />,
    advances: <WalletOutlined />,
    refunds: <SwapOutlined />,
    reconciliation: <AuditOutlined />,
    handoffs: <SolutionOutlined />,
    archive: <FolderOpenOutlined />,
    returns: <SwapOutlined />,
    bloodrequests: <ExperimentOutlined />,
    bloodreturns: <SwapOutlined />,
    meals: <HeartOutlined />,
    system: <SettingOutlined />,
    permissions: <SafetyCertificateOutlined />,
    catalogs: <AppstoreOutlined />,
  };
  const allNav = [
    ...Object.entries(screenLabels).map(([key, label]) => ({
      key,
      label,
      icon: screenIcons[key] || <ApartmentOutlined />,
    })),
    { key: "overview", icon: <DashboardOutlined />, label: "Tổng quan" },
    { key: "reception", icon: <TeamOutlined />, label: "Tiếp nhận & hàng đợi" },
    { key: "appointments", icon: <ScheduleOutlined />, label: "Lịch hẹn" },
    { key: "clinical", icon: <MedicineBoxOutlined />, label: "Khám & bệnh án" },
    { key: "ancillary", icon: <ExperimentOutlined />, label: "Cận lâm sàng" },
    {
      key: "inpatient",
      icon: <ApartmentOutlined />,
      label: "Nội trú & giường",
    },
    { key: "cashier", icon: <WalletOutlined />, label: "Thu ngân & BHYT" },
    {
      key: "pharmacy",
      icon: <MedicineBoxOutlined />,
      label: "Dược & cấp phát",
    },
    { key: "stock", icon: <DatabaseOutlined />, label: "Kho & lĩnh bù" },
    {
      key: "support",
      icon: <HeartOutlined />,
      label: "Máu, dinh dưỡng & trả thuốc",
    },
    { key: "reports", icon: <BarChartOutlined />, label: "Báo cáo" },
    { key: "audit", icon: <HistoryOutlined />, label: "Nhật ký & tích hợp" },
    {
      key: "guide",
      icon: <BookOutlined />,
      label: "Quy trình & hướng dẫn",
    },
  ];
  const nav = workspaceInfo.menus
    .map((key) => allNav.find((n) => n.key === key)!)
    .filter(Boolean);
  const searchOptions = globalSearch.trim()
    ? [
        ...nav
          .filter((n) =>
            n.label
              .toLocaleLowerCase("vi")
              .includes(globalSearch.toLocaleLowerCase("vi")),
          )
          .map((n) => ({
            value: "page:" + n.key,
            label: "Chức năng · " + n.label,
          })),
        ...d.encounters
          .filter((e) =>
            (e.patientName + " NB" + e.patientId + " #" + e.id)
              .toLocaleLowerCase("vi")
              .includes(globalSearch.toLocaleLowerCase("vi")),
          )
          .slice(0, 6)
          .map((e) => ({
            value: "visit:" + e.id,
            label: e.patientName + " · NB" + e.patientId + " · Đợt #" + e.id,
          })),
      ]
    : nav.slice(0, 6).map((n) => ({ value: "page:" + n.key, label: n.label }));
  let content: React.ReactNode;
  if (page === "overview")
    content = (
      <WorkOverview
        workspace={workspace}
        data={d}
        onOpen={openDetail}
        onNavigate={setPage}
      />
    );
  else if (["reception", "clinical", "cashier"].includes(page))
    content = (
      <>
        <Card
          title={
            page === "reception"
              ? "Hàng đợi tiếp nhận"
              : page === "cashier"
                ? "Danh sách chi phí & thanh toán"
                : "Danh sách đợt khám"
          }
          extra={
            <Space>
              {can("RECEPTION") && (
                <>
                  <Button onClick={() => setPatientOpen(true)}>
                    + Hồ sơ NB
                  </Button>
                  <Button type="primary" onClick={reception}>
                    Tiếp nhận
                  </Button>
                </>
              )}
            </Space>
          }
        >
          <Input
            prefix={<SearchOutlined />}
            placeholder="Tìm tên, mã NB hoặc mã đợt"
            value={q}
            onChange={(v) => setQ(v.target.value)}
            className="search"
          />
          {visitTable(
            (page === "cashier" || workspace === "reception"
              ? d.encounters
              : active
            )
              .slice()
              .sort(
                (a, b) =>
                  Number(b.priority) - Number(a.priority) || a.id - b.id,
              ),
          )}
        </Card>
        {page === "reception" && (
          <Card title="Danh mục hồ sơ người bệnh" className="section">
            <Table
              rowKey="id"
              scroll={{ x: "max-content" }}
              dataSource={d.patients}
              columns={[
                { title: "Mã NB", dataIndex: "id" },
                { title: "Họ tên", dataIndex: "name" },
                { title: "Năm sinh", dataIndex: "birthYear" },
                { title: "Dị ứng", dataIndex: "allergy" },
                { title: "Thẻ BHYT", dataIndex: "insuranceNumber" },
              ]}
            />
          </Card>
        )}
        {page === "cashier" && (
          <Card title="Yêu cầu hoàn dịch vụ" className="section">
            <Table
              rowKey="id"
              scroll={{ x: "max-content" }}
              dataSource={d.refunds}
              columns={[
                { title: "Mã", dataIndex: "id" },
                { title: "NB", render: (_, r) => name(r.encounterId) },
                { title: "Lý do", dataIndex: "reason" },
                { title: "Số tiền", render: (_, r) => money(r.amount) },
                { title: "Trạng thái", render: (_, r) => tag(r.status) },
                {
                  title: "",
                  render: (_, r) =>
                    r.status === "PENDING" &&
                    action(
                      "Duyệt hoàn",
                      () => act("/refunds/" + r.id + "/approve"),
                      !can("CASHIER"),
                    ),
                },
              ]}
            />
          </Card>
        )}
      </>
    );
  else if (page === "appointments")
    content = (
      <Card
        title="Lịch hẹn khám"
        extra={
          <Button
            type="primary"
            disabled={!can("RECEPTION")}
            onClick={() =>
              command("Đặt lịch", "/appointments", [
                {
                  name: "patientId",
                  label: "Người bệnh",
                  type: "select",
                  required: true,
                  options: d.patients.map((p) => ({
                    value: p.id,
                    label: p.name,
                  })),
                },
                {
                  name: "room",
                  label: "Phòng",
                  type: "select",
                  options: options(rooms),
                  initial: rooms[0],
                  required: true,
                },
                {
                  name: "appointmentAt",
                  label: "Thời gian hẹn",
                  type: "datetime-local",
                  required: true,
                },
                { name: "reason", label: "Nội dung hẹn" },
              ])
            }
          >
            + Đặt lịch
          </Button>
        }
      >
        <Table
          rowKey="id"
          scroll={{ x: "max-content" }}
          dataSource={d.appointments}
          columns={[
            { title: "Thời gian", render: (_, a) => fmt(a.appointmentAt) },
            { title: "Người bệnh", dataIndex: "patientName" },
            { title: "Phòng khám", dataIndex: "room" },
            { title: "Trạng thái", render: (_, a) => tag(a.status) },
            {
              title: "",
              render: (_, a) =>
                a.status === "BOOKED" && (
                  <Space>
                    {action(
                      "Tiếp đón",
                      () =>
                        command(
                          "Tiếp đón lịch hẹn",
                          "/appointments/" + a.id + "/checkin",
                          [
                            {
                              name: "payer",
                              label: "Đối tượng",
                              type: "select",
                              options: options(["SELF", "BHYT"]),
                              initial: "SELF",
                            },
                            {
                              name: "insurancePercent",
                              label: "Mức hưởng demo",
                              type: "select",
                              options: options(["80", "95", "100"]),
                              initial: "80",
                            },
                          ],
                        ),
                      !can("RECEPTION"),
                    )}
                    {action(
                      "Hủy",
                      () =>
                        command(
                          "Hủy lịch",
                          "/appointments/" + a.id + "/cancel",
                          [reason],
                        ),
                      !can("RECEPTION"),
                    )}
                  </Space>
                ),
            },
          ]}
        />
      </Card>
    );
  else if (page === "inpatient")
    content = (
      <>
        <Alert
          showIcon
          type="info"
          message="Chỉ định nhập viện → thanh toán ngoại trú → Tiếp đón / hồ sơ lập bệnh án → tạm ứng nhập viện → nhận bệnh & xếp giường."
        />
        <Row gutter={[16, 16]} className="section">
          {beds.map((b) => {
            let v = active.find((v) => v.bed === b);
            return (
              <Col xs={24} md={12} xl={8} key={b}>
                <Card className={v ? "bed busy" : "bed"} title={"▤ " + b}>
                  <p>{v ? v.patientName : "Giường trống"}</p>
                  {v ? (
                    <Button onClick={() => openDetail(v.id, "inpatient")}>
                      Hồ sơ nội trú
                    </Button>
                  ) : (
                    <Tag color="default">Giường trống</Tag>
                  )}
                </Card>
              </Col>
            );
          })}
        </Row>
        <Card title="Chờ nhập viện / đang điều trị">
          {visitTable(
            active.filter((v) => v.status.startsWith("ADMISSION") || v.bed),
          )}
        </Card>
      </>
    );
  else if (page === "pharmacy")
    content = (
      <PharmacyDispenseView
        data={d}
        canDispense={can("PHARMACIST")}
        onDispense={(id) => void act("/prescriptions/" + id + "/dispense")}
      />
    );
  else if (page === "stock")
    content = (
      <StockManagementView
        data={d}
        canCreateTransfer={can("PHARMACIST", "NURSE")}
        canApprove={can("PHARMACIST")}
        canReceive={can("PHARMACIST", "NURSE")}
        onCreateTransfer={() =>
          command("Lập phiếu lĩnh", "/transfers", [
            {
              name: "fromItemId",
              label: "Kho xuất",
              type: "select",
              required: true,
              options: d.stock.map((s) => ({
                value: s.id,
                label: `${labels[s.warehouse]} · ${s.name} (Tồn: ${s.quantity})`,
              })),
            },
            {
              name: "toItemId",
              label: "Kho nhận",
              type: "select",
              required: true,
              options: d.stock.map((s) => ({
                value: s.id,
                label: `${labels[s.warehouse]} · ${s.name} (Tồn: ${s.quantity})`,
              })),
            },
            {
              name: "quantity",
              label: "Số lượng",
              type: "number",
              min: 1,
              required: true,
            },
          ])
        }
        onApprove={(id) => void act("/transfers/" + id + "/approve")}
        onReceive={(id) => void act("/transfers/" + id + "/receive")}
      />
    );
  else if (page === "reports")
    content = (
      <>
        <GrafanaDashboard />
        <Row gutter={[16, 16]} className="stats">
          {[
            [
              "Thu tiền thực tế",
              money(
                d.receipts
                  .filter((r) => r.amount > 0)
                  .reduce((s, r) => s + r.amount, 0),
              ),
            ],
            [
              "Chi hoàn thực tế",
              money(
                -d.receipts
                  .filter((r) => r.amount < 0)
                  .reduce((s, r) => s + r.amount, 0),
              ),
            ],
            [
              "Chênh lệch thu/chi",
              money(d.receipts.reduce((s, r) => s + r.amount, 0)),
            ],
            [
              "BHYT mô phỏng",
              money(d.receipts.reduce((s, r) => s + r.insurance, 0)),
            ],
          ].map(([t, v]) => (
            <Col xs={24} md={12} xl={6} key={t}>
              <Card>
                <Statistic title={t} value={v} />
              </Card>
            </Col>
          ))}
        </Row>
        <Card title="Sổ chứng từ">
          <LedgerTable data={d.receipts} name={name} onOpen={setReceipt} />
        </Card>
      </>
    );
  else if (page === "support")
    content = (
      <>
        <Alert
          showIcon
          type="info"
          message="Mô phỏng phiếu hỗ trợ nội trú: lĩnh máu, trả máu, suất ăn và trả thuốc. Không thay thế quy trình an toàn truyền máu thực tế."
        />
        <Card
          className="section"
          title="Phiếu hỗ trợ & chăm sóc"
          extra={
            <Button
              type="primary"
              disabled={!can("DOCTOR", "NURSE")}
              onClick={() =>
                command("Tạo phiếu hỗ trợ", "/care-tasks", [
                  {
                    name: "encounterId",
                    label: "Đợt nội trú",
                    type: "select",
                    required: true,
                    options: active
                      .filter((v) => v.bed)
                      .map((v) => ({
                        value: v.id,
                        label: v.patientName + " · " + v.bed,
                      })),
                  },
                  {
                    name: "type",
                    label: "Loại phiếu",
                    type: "select",
                    required: true,
                    options: [
                      { value: "MEAL", label: "Tổng hợp lĩnh suất ăn" },
                      { value: "BLOOD", label: "Lĩnh máu mô phỏng" },
                      { value: "BLOOD_RETURN", label: "Trả máu mô phỏng" },
                      { value: "DRUG_RETURN", label: "Trả thuốc đã cấp" },
                    ],
                  },
                  {
                    name: "quantity",
                    label: "Số lượng",
                    type: "number",
                    min: 1,
                    max: 1000,
                    required: true,
                  },
                  {
                    name: "prescriptionId",
                    label: "Đơn thuốc (chỉ khi trả thuốc)",
                    type: "select",
                    options: d.prescriptions
                      .filter((r) => r.status === "DISPENSED")
                      .map((r) => ({
                        value: r.id,
                        label:
                          "#" +
                          r.id +
                          " · " +
                          name(r.encounterId) +
                          " · " +
                          r.quantity +
                          " viên",
                      })),
                  },
                  {
                    name: "note",
                    label: "Ghi chú / chỉ định / chế độ ăn",
                    type: "textarea",
                    required: true,
                  },
                ])
              }
            >
              + Tạo phiếu
            </Button>
          }
        >
          <Table
            rowKey="id"
            scroll={{ x: "max-content" }}
            dataSource={tasks}
            columns={[
              { title: "NB", render: (_, t) => name(t.encounterId) },
              {
                title: "Loại",
                render: (_, t) =>
                  ({
                    MEAL: "Lĩnh suất ăn",
                    BLOOD: "Lĩnh máu",
                    BLOOD_RETURN: "Trả máu",
                    DRUG_RETURN: "Trả thuốc",
                  })[t.type] || t.type,
              },
              { title: "SL", dataIndex: "quantity" },
              { title: "Nội dung", dataIndex: "note" },
              { title: "Duyệt / kiểm tra", dataIndex: "approvalNote" },
              { title: "Trạng thái", render: (_, t) => tag(t.status) },
              {
                title: "",
                render: (_, t) =>
                  t.status !== "COMPLETED" &&
                  action(
                    t.status === "REQUESTED"
                      ? "Kiểm tra & duyệt"
                      : t.status === "APPROVED"
                        ? "Xác nhận cấp"
                        : "Điều dưỡng xác nhận nhận / dùng",
                    () =>
                      command(
                        "Xử lý phiếu hỗ trợ",
                        "/care-tasks/" + t.id + "/advance",
                        t.status === "REQUESTED"
                          ? [
                              {
                                name: "approvalNote",
                                label:
                                  t.type === "BLOOD"
                                    ? "Kết quả kiểm tra hòa hợp mô phỏng"
                                    : "Xác nhận duyệt / kiểm tra",
                                required: true,
                              },
                            ]
                          : [],
                      ),
                    t.status === "ISSUED"
                      ? !can("NURSE")
                      : t.type === "MEAL"
                        ? !can("NURSE")
                        : t.type === "DRUG_RETURN"
                          ? !can("PHARMACIST")
                          : !can("TECHNICIAN"),
                  ),
              },
            ]}
          />
        </Card>
      </>
    );
  else if (page === "audit")
    content = (
      <AuditAndOutboxView events={d.events} fallbackAudit={d.audit} />
    );
  else
    content = (
      <Card title="Quy trình dựa trên 3 sơ đồ bạn cung cấp">
        <Typography>
          <Title level={4}>Ngoại trú có BHYT / dịch vụ</Title>
          <p>
            Lấy số → tiếp đón/phân phòng → thu phần tự túc/chênh lệch → khám →
            chỉ định DVKT → thanh toán → lấy mẫu/thực hiện → kết quả về hồ sơ →
            kết luận/kê đơn → quyết toán → trả thẻ → lĩnh thuốc.
          </p>
          <p>
            Các hướng xử trí: hoàn thành khám, điều trị ngoại trú + hẹn khám,
            chuyển phòng, chuyển tuyến, nhập viện, người bệnh không tới. Chuyển
            phòng ở hồ sơ sẽ tạo lượt dịch vụ khám mới.
          </p>
          <Title level={4}>Nội trú</Title>
          <p>
            Chỉ định nhập viện → thu chi phí ngoại trú → Tiếp đón / hồ sơ lập BA
            → thu tạm ứng → khoa nhận bệnh/xếp giường → diễn biến điều trị/chăm
            sóc, y lệnh, CLS, lĩnh thuốc → thanh toán & hoàn tạm ứng → kết thúc
            BA → Tiếp đón / hồ sơ lưu trữ.
          </p>
          <Title level={4}>Vai trò</Title>
          <p>
            reception: tiếp đón/lịch hẹn; doctor: khám/chỉ định; nurse: chăm
            sóc/nhận bệnh; technician: CLS; cashier: thu/hoàn; pharmacist:
            kho/cấp thuốc. Tiếp đón kiêm hồ sơ bệnh án; điều dưỡng kiêm suất ăn;
            kỹ thuật viên kiêm phiếu máu mô phỏng. admin có tất cả quyền. Mật
            khẩu demo: Demo@123.
          </p>
          <Alert
            type="warning"
            message="BHYT mô phỏng"
            description="Hỗ trợ = min(giá DV, giá danh mục demo) × tỷ lệ 80/95/100%. Phần chênh lệch do NB trả. Đây không phải công thức giám định chính thức; chưa xét tuyến, trần, định mức, danh mục và các ngoại lệ pháp lý."
          />
          <Title level={4}>Phạm vi hiện tại</Title>
          <p>
            Đã có REST, PostgreSQL/H2, RBAC, OpenAPI, SSE, PDF và outbox
            RabbitMQ. Thuốc dùng mặt hàng mô phỏng chưa tính viện phí. Máu, dinh
            dưỡng và trả thuốc có phiếu mô phỏng; chưa có kiểm soát lô máu, cấu
            hình chế độ ăn hay định mức. XML BHYT, ký số và LIS/PACS chưa được
            kết nối. Redis/Elasticsearch và bộ giám sát có cấu hình hạ tầng;
            chưa dùng để thay DB hoặc giả lập kết nối thật.
          </p>
          <p>
            Swagger: /swagger-ui/index.html (máy chủ 8090). Tài liệu chạy và
            kiến trúc ở backend/README.md, frontend/README.md.
          </p>
        </Typography>
      </Card>
    );
  const canAdvanceOrder = can("TECHNICIAN", "DOCTOR");
  function advanceOrder(order: Order) {
    const step = ancillaryStep(d, order);
    if (!canAdvanceOrder || !step || step.blocked) return;
    command(
      `${step.action} · ${name(order.encounterId)} · Đợt #${order.encounterId} · ${order.name}`,
      `/orders/${order.id}/advance`,
      order.status === "PROCESSING"
        ? [
            {
              name: "resultText",
              label: "Kết quả giả lập",
              type: "textarea",
              required: true,
            },
          ]
        : [],
    );
  }
  if (page in screenLabels || page === "ancillary")
    content = (
      <Workbench
        key={workspace + page}
        workspace={workspace}
        page={page}
        data={d}
        tasks={tasks}
        onOpen={openDetail}
        onNavigate={setPage}
        onSaved={refresh}
        onAdvanceOrder={canAdvanceOrder ? advanceOrder : undefined}
      />
    );
  if (page === "reception")
    content = (
      <ReceptionDesk
        data={d}
        onSaved={refresh}
        onOpen={openDetail}
        onPatientModal={() => setPatientOpen(true)}
      />
    );
  if (page === "clinical")
    content = (
      <ClinicalQueue
        data={d}
        workspace={workspace}
        onOpen={openDetail}
        onCall={
          can("DOCTOR", "NURSE", "RECEPTION")
            ? (id) => act("/encounters/" + id + "/call")
            : undefined
        }
      />
    );
  if (page === "cashier")
    content = (
      <CashierDesk
        data={d}
        editable={can("CASHIER")}
        onUpdated={refresh}
        onOpen={openDetail}
        onReceipt={setReceipt}
      />
    );
  const orderColumns = [
    { title: "Dịch vụ", dataIndex: "name" },
    { title: "Giá", render: (_: unknown, o: Order) => money(o.price) },
    {
      title: "BHYT demo",
      render: (_: unknown, o: Order) => money(o.insuranceAmount),
    },
    { title: "Trạng thái", render: (_: unknown, o: Order) => tag(o.status) },
    {
      title: "Đã thu",
      render: (_: unknown, o: Order) =>
        o.receiptId ? "Phiếu #" + o.receiptId : "Chưa thu",
    },
    { title: "Kết quả", dataIndex: "resultText" },
    {
      title: "",
      render: (_: unknown, o: Order) => (
        <Space>
          {canAdvanceOrder &&
            (() => {
              const step = ancillaryStep(d, o);
              if (!step) return null;
              return step.blocked ? (
                <Tag color="gold">{step.blocked}</Tag>
              ) : (
                <Button
                  type="primary"
                  size="small"
                  onClick={() => advanceOrder(o)}
                >
                  {step.action}
                </Button>
              );
            })()}
          {!o.receiptId &&
            o.status === "ORDERED" &&
            action(
              "Hủy",
              () =>
                command("Hủy chỉ định", "/orders/" + o.id + "/cancel", [
                  reason,
                ]),
              !can("DOCTOR"),
            )}
          {o.receiptId &&
            o.status === "ORDERED" &&
            !o.refunded &&
            action(
              "Yêu cầu hoàn",
              () =>
                command("Hoàn dịch vụ", "/orders/" + o.id + "/refunds", [
                  reason,
                ]),
              !can("CASHIER"),
            )}
        </Space>
      ),
    },
  ];
  return (
    <ClinicalShell
      workspace={workspace}
      page={page}
      nav={nav}
      username={auth.username}
      isAdmin={rolesNormalized(auth.roles).includes("admin")}
      searchOptions={searchOptions}
      onSearch={setGlobalSearch}
      onSelect={(value) => {
        if (value.startsWith("page:")) setPage(value.slice(5));
        else openDetail(Number(value.slice(6)));
      }}
      onNavigate={(key) => {
        setPage(key);
        setQ("");
      }}
      onRefresh={refresh}
      onLogout={async () => {
        await auth.logout();
        qc.clear();
        logoutSSO();
      }}
      loading={query.isFetching}
      offline={query.isError}
    >
      {query.isError ? (
        <Alert
          type="error"
          showIcon
          message={(query.error as Error).message}
          action={<Button onClick={() => query.refetch()}>Thử lại</Button>}
        />
      ) : query.isLoading ? (
        <div className="loading">
          <Spin size="large" />
        </div>
      ) : (
        content
      )}
      <HisAssistant
        onNavigate={(key) => {
          if (nav.some((item) => item.key === key)) {
            setPage(key);
            setQ("");
          }
        }}
      />
      {patientOpen && (
        <PatientCreateModal
          onCancel={() => setPatientOpen(false)}
          onDone={() => {
            setPatientOpen(false);
            refresh();
          }}
        />
      )}
      <Modal
        open={!!dialog}
        title={dialog?.title}
        onCancel={() => setDialog(null)}
        confirmLoading={saving}
        okText="Xác nhận"
        onOk={() => form.submit()}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v) => {
            if (!dialog) return;
            setSaving(true);
            try {
              const normalized = { ...v };
              for (const f of dialog.fields) {
                if (f.type === "datetime-local" && typeof normalized[f.name] === "string" && normalized[f.name]) {
                  normalized[f.name] = new Date(normalized[f.name]).toISOString();
                }
              }
              await dialog.submit(normalized);
              setDialog(null);
              message.success("Đã lưu thao tác");
            } catch (err) {
              message.error((err as Error).message);
            } finally {
              setSaving(false);
            }
          }}
        >
          {dialog?.fields.map((f) => (
            <Form.Item
              key={f.name}
              name={f.name}
              label={f.label}
              valuePropName={f.type === "switch" ? "checked" : "value"}
              rules={
                f.required
                  ? [{ required: true, message: "Vui lòng nhập " + f.label }]
                  : []
              }
            >
              {f.type === "select" ? (
                <Select
                  options={f.options}
                  showSearch
                  optionFilterProp="label"
                />
              ) : f.type === "number" ? (
                <InputNumber
                  min={f.min ?? 0}
                  max={f.max}
                  precision={0}
                  style={{ width: "100%" }}
                />
              ) : f.type === "switch" ? (
                <Switch />
              ) : f.type === "textarea" ? (
                <Input.TextArea rows={4} />
              ) : (
                <Input
                  type={
                    f.type === "date"
                      ? "date"
                      : f.type === "datetime-local"
                        ? "datetime-local"
                        : "text"
                  }
                />
              )}
            </Form.Item>
          ))}
        </Form>
      </Modal>
      <Drawer
        className="patient-record"
        open={!!e}
        title="Hồ sơ đợt khám"
        width="min(1240px, 100vw)"
        zIndex={950}
        onClose={closeRecord}
        extra={
          <Button disabled={examSaving} onClick={closeRecord}>
            Trở về danh sách
          </Button>
        }
        destroyOnHidden
      >
        {e && (
          <>
            <PatientContext
              encounter={e}
              patient={d.patients.find((p) => p.id === e.patientId)}
              status={
                <>
                  {tag(e.status)}
                  {tag(e.payer)}
                  {e.cardHeld && <Tag color="orange">Đang giữ thẻ BHYT</Tag>}
                </>
              }
            />
            <VisitNextStepBar
              workspace={workspace}
              data={d}
              encounter={e}
              onCall={
                can("DOCTOR", "NURSE", "RECEPTION") && e.status === "WAITING"
                  ? () => void act("/encounters/" + e.id + "/call")
                  : undefined
              }
              onOpenTab={setTab}
              onCloseVisit={
                can("DOCTOR") && !examDirty && !examSaving
                  ? () => setCloseTarget(e)
                  : undefined
              }
            />
            <VisitProgress
              data={d}
              encounter={e}
              onOpen={setTab}
              tabs={
                workspace === "admin"
                  ? ["exam", "orders", "billing", "prescriptions"]
                  : workspace === "doctor"
                    ? ["exam", "orders", "prescriptions"]
                    : workspace === "cashier"
                      ? ["billing", "orders"]
                      : workspace === "pharmacist"
                        ? ["prescriptions"]
                        : ["orders"]
              }
            />
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={[
                {
                  key: "exam",
                  label: (
                    <Space size={6}>
                      <MedicineBoxOutlined />
                      <span>Bệnh án & xử trí</span>
                    </Space>
                  ),
                  children: (
                    <>
                      {can("DOCTOR") && !e.closed ? (
                        <QuickExam
                          key={e.id}
                          encounter={e}
                          pendingTests={
                            orders.filter(
                              (o) =>
                                o.kind !== "EXAM" &&
                                !["COMPLETED", "CANCELLED"].includes(o.status),
                            ).length
                          }
                          onSaved={refresh}
                          onDirty={setExamDirty}
                          onBusy={setExamSaving}
                          onOrders={() => setTab("orders")}
                        />
                      ) : (
                        <Descriptions
                          bordered
                          size="small"
                          column={{ xs: 1, sm: 2 }}
                          items={[
                            {
                              key: "d",
                              label: "Chẩn đoán",
                              children: e.diagnosis || "Chưa ghi nhận",
                            },
                            {
                              key: "v",
                              label: "Sinh hiệu",
                              children: e.vitals || "—",
                            },
                            {
                              key: "n",
                              label: "Nội dung khám",
                              children: e.clinicalNote || "—",
                            },
                            {
                              key: "f",
                              label: "Hẹn khám",
                              children: e.followup || "—",
                            },
                            {
                              key: "dis",
                              label: "Hướng xử trí",
                              children: labels[e.disposition] || "—",
                            },
                          ]}
                        />
                      )}
                      <Space className="section" wrap>
                        <Button
                          disabled={!can("DOCTOR", "NURSE", "RECEPTION")}
                          onClick={() =>
                            clinicalPdf("encounters", e.id).catch((err) =>
                              message.error(err.message),
                            )
                          }
                        >
                          Phiếu khám PDF
                        </Button>

                        <Button
                          disabled={
                            !can("DOCTOR") ||
                            e.closed ||
                            examDirty ||
                            examSaving
                          }
                          title={
                            examDirty
                              ? "Lưu bệnh án đang nhập trước khi chuyển bước"
                              : undefined
                          }
                          onClick={() =>
                            command(
                              "Chuyển phòng khám",
                              "/encounters/" + e.id + "/room",
                              [
                                {
                                  name: "room",
                                  label: "Phòng nhận",
                                  type: "select",
                                  options: options(rooms),
                                  required: true,
                                },
                              ],
                            )
                          }
                        >
                          Chuyển phòng
                        </Button>
                        <Button
                          disabled={
                            !can("DOCTOR") ||
                            e.closed ||
                            examDirty ||
                            examSaving
                          }
                          title={
                            examDirty
                              ? "Lưu bệnh án đang nhập trước khi chuyển bước"
                              : undefined
                          }
                          onClick={() => setCloseTarget(e)}
                        >
                          Kết thúc đợt / ra viện
                        </Button>
                      </Space>
                    </>
                  ),
                },
                {
                  key: "orders",
                  label: (
                    <Space size={6}>
                      <ExperimentOutlined />
                      <span>Dịch vụ & kết quả</span>
                    </Space>
                  ),
                  children: (
                    <>
                      {can("DOCTOR") && !e.closed && (
                        <QuickOrder
                          key={e.id}
                          encounterId={e.id}
                          orders={orders}
                          onSaved={refresh}
                        />
                      )}
                      <Table
                        rowKey="id"
                        scroll={{ x: "max-content" }}
                        dataSource={orders}
                        columns={orderColumns}
                        pagination={false}
                        className="section"
                      />
                    </>
                  ),
                },
                {
                  key: "billing",
                  label: (
                    <Space size={6}>
                      <WalletOutlined />
                      <span>Viện phí / BHYT</span>
                    </Space>
                  ),
                  children: (
                    <>
                      <Alert
                        type="warning"
                        showIcon
                        message="BHYT mô phỏng: phần hỗ trợ theo giá danh mục demo và tỷ lệ đã chọn khi tiếp nhận. Chưa phải quyết toán BHYT chính thức."
                      />
                      <Row gutter={20} className="section">
                        <Col xs={24} md={14}>
                          <Title level={5}>Dịch vụ chưa thanh toán</Title>
                          <Table
                            rowKey="id"
                            dataSource={pending}
                            pagination={false}
                            columns={orderColumns.slice(0, 3)}
                          />
                          <PaymentPanel
                            key={e.id}
                            encounter={e}
                            orders={pending}
                            disabled={!can("CASHIER") || e.closed}
                            onUpdated={refresh}
                            onPay={async (v) => {
                              await api(
                                "/encounters/" + e.id + "/payments",
                                "POST",
                                v,
                              );
                              await refresh();
                            }}
                          />
                        </Col>
                        <Col xs={24} md={10}>
                          <Card title="Tạm ứng" size="small">
                            <Statistic value={e.depositBalance} suffix="₫" />
                            <Space wrap>
                              <Button
                                disabled={!can("CASHIER") || e.closed}
                                onClick={() =>
                                  command(
                                    "Thu tạm ứng",
                                    "/encounters/" + e.id + "/deposits",
                                    [
                                      {
                                        name: "amount",
                                        label: "Số tiền",
                                        type: "number",
                                        min: 1,
                                        max: 1000000000,
                                        required: true,
                                      },
                                      {
                                        name: "method",
                                        label: "Phương thức",
                                        type: "select",
                                        options: options(["CASH", "BANK"]),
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
                                disabled={
                                  !can("CASHIER") ||
                                  !e.depositBalance ||
                                  e.closed
                                }
                                onClick={() =>
                                  command(
                                    "Hoàn số dư tạm ứng",
                                    "/encounters/" + e.id + "/deposit-refund",
                                    [reason],
                                  )
                                }
                              >
                                Hoàn tạm ứng
                              </Button>
                              <Button
                                disabled={
                                  !can("CASHIER", "RECEPTION") ||
                                  !e.cardHeld ||
                                  e.closed
                                }
                                onClick={() =>
                                  act("/encounters/" + e.id + "/card-return")
                                }
                              >
                                Trả thẻ BHYT
                              </Button>
                            </Space>
                          </Card>
                          <Title level={5} className="section">
                            Chứng từ đợt khám
                          </Title>
                          {d.receipts
                            .filter((r) => r.encounterId === e.id)
                            .map((r) => (
                              <Card
                                key={r.id}
                                size="small"
                                className="receipt-row"
                              >
                                <Space>
                                  <b>#{r.id}</b>
                                  {labels[r.type]}
                                  <Tag>{labels[r.method] || r.method}</Tag>
                                  <b>{money(r.amount)}</b>
                                  {action("Xem", () => setReceipt(r))}
                                </Space>
                              </Card>
                            ))}
                        </Col>
                      </Row>
                    </>
                  ),
                },
                {
                  key: "prescriptions",
                  label: (
                    <Space size={6}>
                      <DatabaseOutlined />
                      <span>Đơn thuốc & vật tư</span>
                    </Space>
                  ),
                  children: (
                    <>
                      <Alert
                        type="warning"
                        showIcon
                        message="Danh mục thuốc & vật tư y tế phục vụ thực hành đồ án; chưa tính viện phí và không thay thế đơn điều trị thật."
                      />
                      <Button
                        className="section"
                        type="primary"
                        icon={<PlusOutlined />}
                        disabled={!can("DOCTOR") || e.closed}
                        onClick={() =>
                          command(
                            "Kê đơn thuốc / vật tư y tế",
                            "/encounters/" + e.id + "/prescriptions",
                            [
                              {
                                name: "drugCode",
                                label: "Thuốc / Vật tư y tế",
                                type: "select",
                                required: true,
                                initial: "PARA-500",
                                options: pharmacyCatalog.map((item) => ({
                                  value: item.code,
                                  label: `[${labels[item.category]}] ${item.name} (${item.unit})`,
                                })),
                              },
                              {
                                name: "quantity",
                                label: "Số lượng",
                                type: "number",
                                min: 1,
                                max: 1000,
                                initial: 10,
                                required: true,
                              },
                              {
                                name: "instruction",
                                label: "Hướng dẫn sử dụng / ghi chú",
                                required: true,
                                initial: "Sáng 1, tối 1 sau ăn (mô phỏng)",
                              },
                            ],
                          )
                        }
                      >
                        Kê đơn thuốc / vật tư
                      </Button>
                      <Table
                        rowKey="id"
                        scroll={{ x: "max-content" }}
                        dataSource={d.prescriptions.filter(
                          (r) => r.encounterId === e.id,
                        )}
                        columns={[
                          { title: "Thuốc", dataIndex: "name" },
                          { title: "SL", dataIndex: "quantity" },
                          { title: "Ghi chú", dataIndex: "instruction" },
                          {
                            title: "Trạng thái",
                            render: (_, r) => tag(r.status),
                          },
                          {
                            title: "",
                            render: (_, r) =>
                              action(
                                "PDF",
                                () =>
                                  clinicalPdf("prescriptions", r.id).catch(
                                    (err) => message.error(err.message),
                                  ),
                                !can("DOCTOR", "PHARMACIST", "RECEPTION"),
                              ),
                          },
                        ]}
                      />
                    </>
                  ),
                },
                {
                  key: "inpatient",
                  label: (
                    <Space size={6}>
                      <ApartmentOutlined />
                      <span>Nội trú / Tiếp đón / hồ sơ</span>
                    </Space>
                  ),
                  children: (
                    <>
                      <Descriptions
                        bordered
                        size="small"
                        items={[
                          {
                            key: "file",
                            label: "Bệnh án",
                            children: e.admissionFile ? "Đã lập" : "Chưa lập",
                          },
                          {
                            key: "bed",
                            label: "Giường / khoa",
                            children:
                              (e.bed || "Chưa nhận bệnh") +
                              " / " +
                              (e.department || "—"),
                          },
                          {
                            key: "archive",
                            label: "Lưu trữ",
                            children: e.archived
                              ? "Đã lưu trữ"
                              : "Chưa lưu trữ",
                          },
                        ]}
                      />
                      <Space wrap className="section">
                        <Button
                          disabled={
                            !can("RECEPTION") || e.closed || e.admissionFile
                          }
                          onClick={() =>
                            act("/encounters/" + e.id + "/admission-file")
                          }
                        >
                          Tiếp đón / hồ sơ lập bệnh án
                        </Button>
                        <Button
                          disabled={!can("NURSE") || e.closed || !!e.bed}
                          onClick={() =>
                            command(
                              "Nhận bệnh & xếp giường",
                              "/encounters/" + e.id + "/admit",
                              [
                                {
                                  name: "bed",
                                  label: "Giường trống",
                                  type: "select",
                                  required: true,
                                  options: options(
                                    beds.filter(
                                      (b) => !active.some((v) => v.bed === b),
                                    ),
                                  ),
                                },
                                {
                                  name: "department",
                                  label: "Khoa",
                                  type: "select",
                                  options: options(["Nội", "Ngoại", "Nhi"]),
                                  required: true,
                                },
                              ],
                            )
                          }
                        >
                          Nhận bệnh / xếp giường
                        </Button>
                        <Button
                          disabled={
                            !can("DOCTOR", "NURSE") || e.closed || !e.bed
                          }
                          onClick={() =>
                            command(
                              "Chuyển khoa / giường",
                              "/encounters/" + e.id + "/ward-transfer",
                              [
                                {
                                  name: "bed",
                                  label: "Giường nhận",
                                  type: "select",
                                  required: true,
                                  options: options(
                                    beds.filter(
                                      (b) => !active.some((v) => v.bed === b),
                                    ),
                                  ),
                                },
                                {
                                  name: "department",
                                  label: "Khoa nhận",
                                  type: "select",
                                  required: true,
                                  options: options(["Nội", "Ngoại", "Nhi"]),
                                },
                              ],
                            )
                          }
                        >
                          Chuyển khoa
                        </Button>
                        <Button
                          disabled={
                            !can("DOCTOR", "NURSE") || e.closed || !e.bed
                          }
                          onClick={() =>
                            command(
                              "Diễn biến điều trị / chăm sóc",
                              "/encounters/" + e.id + "/progress",
                              [
                                {
                                  name: "text",
                                  label: "Diễn biến / theo dõi / chăm sóc",
                                  type: "textarea",
                                  required: true,
                                },
                              ],
                            )
                          }
                        >
                          Ghi diễn biến
                        </Button>
                        <Button
                          disabled={
                            !can("RECEPTION") || !e.closed || e.archived
                          }
                          onClick={() =>
                            act("/encounters/" + e.id + "/archive")
                          }
                        >
                          Tiếp đón / hồ sơ lưu trữ BA
                        </Button>
                      </Space>
                      <Card title="Diễn biến điều trị" className="section">
                        <pre className="progress">
                          {e.progress || "Chưa có diễn biến."}
                        </pre>
                      </Card>
                    </>
                  ),
                },
              ].filter((item) =>
                workspace === "admin" || workspace === "cashier"
                  ? ["billing", "orders"].includes(item.key) ||
                    workspace === "admin"
                  : workspace === "doctor"
                    ? ["exam", "orders", "prescriptions", "inpatient"].includes(
                        item.key,
                      )
                    : workspace === "reception" || workspace === "nurse"
                      ? ["inpatient", "orders"].includes(item.key)
                      : workspace === "technician"
                        ? item.key === "orders"
                        : workspace === "pharmacist"
                          ? item.key === "prescriptions"
                          : false,
              )}
            />
          </>
        )}
      </Drawer>
      <DischargeReadinessModal
        encounter={closeTarget}
        data={d}
        tasks={tasks}
        onClose={() => setCloseTarget(null)}
        onNavigateTab={setTab}
        onUpdated={refresh}
      />
      <ReceiptPreviewModal
        receipt={receipt}
        patientName={receipt ? name(receipt.encounterId) : ""}
        canExportPdf={can("CASHIER", "RECEPTION")}
        onClose={() => setReceipt(null)}
      />
    </ClinicalShell>
  );
}
export default function App() {
  const auth = useAuth();
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const listener = () => setPath(location.pathname);
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);
  const role = defaultWorkspace(auth.roles);
  useEffect(() => {
    if (auth.username && (path === "/" || path === "")) {
      history.replaceState({}, "", "/" + role);
      setPath("/" + role);
    }
  }, [auth.username, role, path]);
  if (path === "/payment-return") return <PaymentReturn />;
  if (!auth.username) return <Login />;
  const originalPath = path.split("/")[1] || role;
  const requested = retiredRoutes[originalPath] || originalPath;
  const roles = rolesNormalized(auth.roles);
  if (requested === "client")
    return roles.includes("patient") ? (
      <PatientPortal />
    ) : (
      <div className="loading">
        <Card title="Cổng dành cho người bệnh">
          <p>Đăng nhập bằng tài khoản người bệnh đã liên kết hồ sơ.</p>
          <Button onClick={() => auth.logout()}>Đăng nhập lại</Button>
        </Card>
      </div>
    );
  if (
    !(requested in workspaces) ||
    (!roles.includes("admin") && !roles.includes(requested))
  )
    return (
      <div className="loading">
        <Card title="Bạn không có quyền vào không gian này">
          <Button onClick={() => navigate("/" + role)}>
            Về trang làm việc của tôi
          </Button>
        </Card>
      </div>
    );
  return <StaffApp key={requested} workspace={requested as Workspace} />;
}
