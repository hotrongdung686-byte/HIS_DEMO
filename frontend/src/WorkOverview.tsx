import { Button, Card, Table, Tag } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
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
    inExam = active.filter((e) =>
      ["IN_EXAM", "CALLED", "EXAMINED"].includes(e.status),
    ),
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
    },
    {
      title: "Chờ tiếp nhận & khám",
      value: waiting.length,
      note: `${d.appointments.filter((a) => a.status === "BOOKED").length} lịch hẹn sắp tới`,
      page: "reception",
    },
    {
      title: "Giường nội trú",
      value: `${inpatients.length} / ${beds.length}`,
      note: `Công suất ${beds.length ? Math.round((inpatients.length / beds.length) * 100) : 0}%`,
      page: "inpatient",
    },
    {
      title: "Tạm ứng còn dư",
      value: money(active.reduce((s, e) => s + e.depositBalance, 0)),
      note: `${unpaidOrders.length} chỉ định chờ thu`,
      page: "cashier",
    },
  ];

  const flowStages = [
    {
      title: "Tiếp đón & chờ khám",
      count: waiting.length,
      unit: "lượt",
      page: "reception",
    },
    {
      title: "Phòng khám bác sĩ",
      count: inExam.length,
      unit: "lượt",
      page: "clinical",
    },
    {
      title: "Cận lâm sàng",
      count: pendingOrders.length,
      unit: "chỉ định",
      page: "ancillary",
    },
    {
      title: "Viện phí & BHYT",
      count: unpaidOrders.length,
      unit: "chờ thu",
      page: "cashier",
    },
    {
      title: "Dược & cấp phát",
      count: pendingRx.length,
      unit: "đơn chờ",
      page: "pharmacy",
    },
    {
      title: "Điều trị nội trú",
      count: inpatients.length,
      unit: "giường",
      page: "inpatient",
    },
  ];

  return (
    <div className="work-overview">
      <div className="care-page-heading">
        <div>
          <h1>
            {workspace === "admin"
              ? "Trung tâm điều hành"
              : info.title}
          </h1>
          <p>{info.subtitle}</p>
        </div>
        <span className="care-page-meta">{active.length} đợt đang phục vụ</span>
      </div>

      <div className="work-summary">
        {metrics.map((m, idx) => {
          const canOpen = allowed(m.page);
          return (
            <button
              key={m.title}
              type="button"
              className={`kpi-card${idx === 0 ? " is-lead" : ""}`}
              disabled={!canOpen}
              onClick={() => canOpen && onNavigate(m.page)}
            >
              <div className="kpi-card-top">
                <span className="kpi-title">{m.title}</span>
                {canOpen && <ArrowRightOutlined className="kpi-arrow" />}
              </div>
              <strong>{m.value}</strong>
              <small className="kpi-note">{m.note}</small>
            </button>
          );
        })}
      </div>

      <section
        className="his-flow-strip"
        aria-label="Luồng khám chữa bệnh toàn viện"
      >
        <div className="his-flow-head">
          <h2>Dòng chảy khám chữa bệnh</h2>
          <span>Chọn từng chặng để mở hàng đợi tương ứng</span>
        </div>
        <div className="his-flow-grid">
          {flowStages.map((stage) => {
            const canOpen = allowed(stage.page);
            return (
              <button
                key={stage.title}
                type="button"
                className={`his-flow-node${stage.count > 0 ? " has-work" : ""}`}
                disabled={!canOpen}
                onClick={() => canOpen && onNavigate(stage.page)}
              >
                <div className="his-flow-node-top">
                  <span className="his-flow-stage-label">{stage.title}</span>
                  <span className="his-flow-dot" aria-hidden="true" />
                </div>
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
        <h2>Tác vụ nhanh</h2>
        <div>
          {info.tasks.map(([key, label]) => (
            <button key={key} type="button" onClick={() => onNavigate(key)}>
              <span>{label}</span>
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
                align: "right",
                render: (_, r) => (
                  <span className="mono">{r.waiting}</span>
                ),
              },
              {
                title: "Đang phục vụ",
                align: "right",
                render: (_, r) => (
                  <span className="mono">{r.active}</span>
                ),
              },
            ]}
          />
        </Card>
        <Card title="Nhật ký thao tác gần đây">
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
                  <div className="sub mono">
                    NB{String(e.patientId).padStart(5, "0")} · #{e.id}
                  </div>
                </div>
              ),
            },
            { title: "Phòng", dataIndex: "room" },
            {
              title: "Trạng thái",
              render: (_, e) => (
                <Tag>{labels[e.status] || e.status}</Tag>
              ),
            },
            {
              title: "",
              align: "right",
              render: (_, e) => (
                <Button size="small" onClick={() => onOpen(e.id)}>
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
