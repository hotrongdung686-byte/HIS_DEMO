import { Button, Card, Table, Tag } from "antd";
import {
  ArrowRightOutlined,
  TeamOutlined,
  MedicineBoxOutlined,
  ExperimentOutlined,
  WalletOutlined,
  ApartmentOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import { money, labels, beds, type State } from "./types";
import { workspaces, type Workspace } from "./workspaces";
import GrafanaDashboard from "./GrafanaDashboard";

export default function WorkOverview({
  workspace,
  data: d,
  onNavigate,
  onOpen,
}: {
  workspace: Workspace;
  data: State;
  onNavigate: (page: string) => void;
  onOpen: (id: number, tab?: string) => void;
}) {
  const active = d.encounters.filter((e) => !e.closed),
    waiting = active.filter((e) => e.status === "WAITING"),
    inExam = active.filter((e) => e.status === "IN_EXAM"),
    inpatients = active.filter((e) => !!e.bed),
    pendingOrders = d.orders.filter(
      (o) =>
        o.kind !== "EXAM" &&
        !["COMPLETED", "CANCELLED"].includes(o.status),
    ),
    unpaidOrders = d.orders.filter(
      (o) => !o.receiptId && o.status !== "CANCELLED",
    ),
    pendingRx = d.prescriptions.filter((p) => p.status !== "DISPENSED"),
    info = workspaces[workspace];
  const allowed = (page: string) =>
    (info.menus as readonly string[]).includes(page);

  const metrics = [
    {
      title: "Đang phục vụ",
      value: active.length,
      note: `${inExam.length} đang khám · ${waiting.length} chờ`,
      page: "clinical",
      tone: "kpi-blue",
      icon: <TeamOutlined />,
    },
    {
      title: "Chờ khám",
      value: waiting.length,
      note: "Hàng đợi tiếp nhận & phòng khám",
      page: "reception",
      tone: "kpi-amber",
      icon: <ClockCircleOutlined />,
    },
    {
      title: "Giường nội trú",
      value: `${inpatients.length} / ${beds.length}`,
      note: `Công suất ${beds.length ? Math.round((inpatients.length / beds.length) * 100) : 0}%`,
      page: "inpatient",
      tone: "kpi-teal",
      icon: <ApartmentOutlined />,
    },
    {
      title: "Tạm ứng còn dư",
      value: money(active.reduce((s, e) => s + e.depositBalance, 0)),
      note: `${unpaidOrders.length} chỉ định chờ thu`,
      page: "cashier",
      tone: "kpi-violet",
      icon: <WalletOutlined />,
    },
  ];

  // Hospital end-to-end live workflow strip (inspired by ISOFH Sakura & FPT.eHospital IOC)
  const flowStages = [
    {
      step: "01",
      title: "Tiếp đón & Chờ khám",
      count: waiting.length,
      unit: "lượt",
      page: "reception",
      icon: <TeamOutlined />,
    },
    {
      step: "02",
      title: "Phòng khám bác sĩ",
      count: inExam.length,
      unit: "lượt",
      page: "clinical",
      icon: <MedicineBoxOutlined />,
    },
    {
      step: "03",
      title: "Cận lâm sàng",
      count: pendingOrders.length,
      unit: "chỉ định",
      page: "ancillary",
      icon: <ExperimentOutlined />,
    },
    {
      step: "04",
      title: "Viện phí & BHYT",
      count: unpaidOrders.length,
      unit: "khoản chờ thu",
      page: "cashier",
      icon: <WalletOutlined />,
    },
    {
      step: "05",
      title: "Dược & Cấp phát",
      count: pendingRx.length,
      unit: "đơn chờ cấp",
      page: "pharmacy",
      icon: <CheckCircleOutlined />,
    },
    {
      step: "06",
      title: "Điều trị nội trú",
      count: inpatients.length,
      unit: "giường",
      page: "inpatient",
      icon: <ApartmentOutlined />,
    },
  ];

  return (
    <div className="work-overview">
      <div className="care-page-heading">
        <div>
          <h1>
            {workspace === "admin"
              ? "Trung tâm điều hành bệnh viện"
              : "Không gian làm việc của bạn"}
          </h1>
          <p>{info.subtitle}</p>
        </div>
        <Tag color="blue">{active.length} đợt đang phục vụ</Tag>
      </div>

      <div className="work-summary">
        {metrics.map((m) => (
          <div key={m.title} className={`kpi-card ${m.tone}`}>
            <div className="kpi-card-top">
              <span className="kpi-icon">{m.icon}</span>
              <span className="kpi-title">{m.title}</span>
            </div>
            <strong>{m.value}</strong>
            <small className="kpi-note">{m.note}</small>
            {allowed(m.page) && (
              <button onClick={() => onNavigate(m.page)}>
                Mở màn hình <ArrowRightOutlined />
              </button>
            )}
          </div>
        ))}
      </div>

      <section className="his-flow-strip" aria-label="Luồng khám chữa bệnh toàn viện">
        <div className="his-flow-head">
          <h2>Luồng khám chữa bệnh trực tiếp</h2>
          <span>Bấm vào từng chặng để xử lý nhanh</span>
        </div>
        <div className="his-flow-grid">
          {flowStages.map((stage) => {
            const canOpen = allowed(stage.page);
            return (
              <button
                key={stage.step}
                type="button"
                className={`his-flow-node${stage.count > 0 ? " has-work" : ""}`}
                disabled={!canOpen}
                onClick={() => canOpen && onNavigate(stage.page)}
              >
                <div className="his-flow-node-top">
                  <span className="his-flow-icon">{stage.icon}</span>
                  <span className="his-flow-step">{stage.step}</span>
                </div>
                <strong>{stage.title}</strong>
                <div className="his-flow-metric">
                  <b>{stage.count}</b>
                  <small>{stage.unit}</small>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {(workspace === "admin" || workspace === "cashier") && (
        <GrafanaDashboard />
      )}

      <section className="work-actions">
        <h2>Tác vụ nhanh theo vai trò</h2>
        <div>
          {info.tasks.map(([key, label], i) => (
            <button key={key} onClick={() => onNavigate(key)}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <strong>{label}</strong>
              <ArrowRightOutlined />
            </button>
          ))}
        </div>
      </section>

      <div className="work-overview-grid">
        <Card title="Tình hình phòng khám">
          <Table
            pagination={false}
            rowKey="room"
            dataSource={["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"].map(
              (room) => ({
                room,
                waiting: waiting.filter((e) => e.room === room).length,
                active: active.filter((e) => e.room === room).length,
              }),
            )}
            columns={[
              { title: "Phòng khám", dataIndex: "room" },
              {
                title: "Chờ khám",
                render: (_, r) => (
                  <Tag color={r.waiting > 0 ? "gold" : "default"}>
                    {r.waiting}
                  </Tag>
                ),
              },
              {
                title: "Đang phục vụ",
                render: (_, r) => (
                  <Tag color={r.active > 0 ? "blue" : "default"}>
                    {r.active}
                  </Tag>
                ),
              },
            ]}
          />
        </Card>
        <Card title="Thao tác gần đây">
          <div className="work-audit">
            {[...d.audit]
              .sort((a, b) => b.id - a.id)
              .slice(0, 5)
              .map((a) => (
                <div key={a.id}>
                  <span />
                  <div>
                    <strong>{a.action}</strong>
                    <small>
                      {a.actor} ·{" "}
                      {new Date(a.createdAt).toLocaleString("vi-VN")}
                    </small>
                  </div>
                </div>
              ))}
          </div>
        </Card>
      </div>
      <Card title="Người bệnh đang phục vụ" className="section">
        <Table
          rowKey="id"
          scroll={{ x: 640 }}
          dataSource={active}
          pagination={{ pageSize: 5 }}
          columns={[
            {
              title: "Người bệnh",
              render: (_, e) => (
                <div>
                  <strong>{e.patientName}</strong>
                  <div className="sub">
                    NB{String(e.patientId).padStart(5, "0")} · Đợt #{e.id}
                  </div>
                </div>
              ),
            },
            { title: "Phòng", dataIndex: "room" },
            {
              title: "Trạng thái",
              render: (_, e) => (
                <Tag color="blue">{labels[e.status] || e.status}</Tag>
              ),
            },
            {
              title: "",
              render: (_, e) => (
                <Button type="primary" ghost onClick={() => onOpen(e.id)}>
                  Mở hồ sơ
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
