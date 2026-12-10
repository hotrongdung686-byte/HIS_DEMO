import { useState } from "react";
import { Button, Card, Empty, Segmented, Table, Tag } from "antd";
import {
  ArrowRightOutlined,
  TeamOutlined,
  MedicineBoxOutlined,
  ExperimentOutlined,
  WalletOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import type { State, Encounter } from "./types";
import { labels, money, beds } from "./types";
import { workspaces, type Workspace } from "./workspaces";
import HospitalScene from "./HospitalScene";
import type { CareTask } from "./Workbench";

export default function WorkspaceDashboard({
  workspace,
  data: d,
  tasks,
  onOpen,
  onNavigate,
}: {
  workspace: Workspace;
  data: State;
  tasks: CareTask[];
  onOpen: (id: number, tab?: string) => void;
  onNavigate: (page: string) => void;
}) {
  const [days, setDays] = useState(7);
  const info = workspaces[workspace];
  const active = d.encounters.filter((e) => !e.closed);
  const waiting = active.filter((e) => e.status === "WAITING");
  const pending = d.orders.filter(
    (o) =>
      o.status !== "COMPLETED" && o.status !== "CANCELLED" && o.kind !== "EXAM",
  );
  const unpaid = d.orders.filter(
    (o) => !o.receiptId && o.status !== "CANCELLED",
  );
  const prescriptions = d.prescriptions.filter((p) => p.status !== "DISPENSED");
  const metrics: Record<
    Workspace,
    { label: string; value: string | number; note: string; page: string }[]
  > = {
    admin: [
      {
        label: "Đợt đang phục vụ",
        value: active.length,
        note: "Ngoại trú và nội trú",
        page: "clinical",
      },
      {
        label: "Chờ khám",
        value: waiting.length,
        note: "Trong hàng đợi tiếp nhận",
        page: "reception",
      },
      {
        label: "Giường đang sử dụng",
        value: `${active.filter((e) => e.bed).length} / ${beds.length}`,
        note: "Theo phân giường hiện tại",
        page: "inpatient",
      },
      {
        label: "Chi phí chưa thu",
        value: money(
          unpaid.reduce((s, o) => s + o.price - o.insuranceAmount, 0),
        ),
        note: "Phần người bệnh trước hỗ trợ",
        page: "cashier",
      },
    ],
    reception: [
      {
        label: "Chờ khám",
        value: waiting.length,
        note: "Đã tiếp nhận tại quầy",
        page: "reception",
      },
      {
        label: "Lịch hẹn đang chờ",
        value: d.appointments.filter((a) => a.status === "BOOKED").length,
        note: "Tất cả lịch chưa tiếp nhận",
        page: "appointments",
      },
      {
        label: "Chờ lập bệnh án",
        value: active.filter((e) => e.status === "ADMISSION_ORDERED").length,
        note: "Đã có chỉ định nhập viện",
        page: "handoffs",
      },
      {
        label: "Chờ lưu trữ",
        value: d.encounters.filter(
          (e) => e.closed && !e.archived && e.admissionFile,
        ).length,
        note: "Bệnh án nội trú đã kết thúc",
        page: "archive",
      },
    ],
    doctor: [
      {
        label: "Người bệnh chờ khám",
        value: waiting.length,
        note: "Hàng đợi hiện tại",
        page: "clinical",
      },
      {
        label: "Đang điều trị nội trú",
        value: active.filter((e) => e.bed).length,
        note: "Cần theo dõi tại khoa",
        page: "wardrounds",
      },
      {
        label: "Chỉ định đang xử lý",
        value: pending.length,
        note: "Xét nghiệm và chẩn đoán hình ảnh",
        page: "ancillary",
      },
      {
        label: "Đã khám",
        value: active.filter((e) => e.status === "EXAMINED").length,
        note: "Trong các đợt chưa kết thúc",
        page: "discharges",
      },
    ],
    nurse: [
      {
        label: "Đang nằm viện",
        value: active.filter((e) => e.bed).length,
        note: "Người bệnh đã nhận giường",
        page: "inpatient",
      },
      {
        label: "Chờ nhận vào khoa",
        value: active.filter((e) => e.status === "ADMISSION_READY").length,
        note: "Đã lập bệnh án nhập viện",
        page: "inpatient",
      },
      {
        label: "Thuốc đã cấp",
        value: d.prescriptions.filter((p) => p.status === "DISPENSED").length,
        note: "Tra cứu để thực hiện thuốc",
        page: "medications",
      },
      {
        label: "Suất ăn chờ xử lý",
        value: tasks.filter(
          (t) => t.type === "MEAL" && t.status !== "COMPLETED",
        ).length,
        note: "Phiếu chưa hoàn tất",
        page: "meals",
      },
    ],
    technician: [
      {
        label: "Chỉ định chờ xử lý",
        value: pending.length,
        note: "Không gồm dịch vụ khám",
        page: "ancillary",
      },
      {
        label: "Chờ lấy mẫu",
        value: pending.filter((o) => o.status === "ORDERED").length,
        note: "Theo chỉ định chưa thực hiện",
        page: "samples",
      },
      {
        label: "Kết quả đã trả",
        value: d.orders.filter(
          (o) => o.kind !== "EXAM" && o.status === "COMPLETED",
        ).length,
        note: "Toàn bộ kết quả đã hoàn tất",
        page: "results",
      },
      {
        label: "Phiếu máu đang xử lý",
        value: tasks.filter(
          (t) => t.type.startsWith("BLOOD") && t.status !== "COMPLETED",
        ).length,
        note: "Lĩnh và trả máu mô phỏng",
        page: "bloodrequests",
      },
    ],
    cashier: [
      {
        label: "Dịch vụ chưa thu",
        value: unpaid.length,
        note: "Dịch vụ chưa có phiếu thu",
        page: "cashier",
      },
      {
        label: "Tạm ứng còn dư",
        value: money(active.reduce((s, e) => s + e.depositBalance, 0)),
        note: "Số dư đợt chưa kết thúc",
        page: "advances",
      },
      {
        label: "Chờ duyệt hoàn",
        value: d.refunds.filter((r) => r.status === "PENDING").length,
        note: "Yêu cầu hoàn dịch vụ",
        page: "refunds",
      },
      {
        label: "Chứng từ đã lập",
        value: d.receipts.length,
        note: "Thu, tạm ứng và hoàn tiền",
        page: "reconciliation",
      },
    ],
    pharmacist: [
      {
        label: "Đơn chờ cấp",
        value: prescriptions.length,
        note: "Đơn thuốc chưa cấp phát",
        page: "pharmacy",
      },
      {
        label: "Mặt hàng trong kho",
        value: d.stock.length,
        note: "Theo từng kho và lô",
        page: "stock",
      },
      {
        label: "Phiếu lĩnh chưa xong",
        value: d.transfers.filter((t) => t.status !== "RECEIVED").length,
        note: "Duyệt xuất và xác nhận nhập",
        page: "stock",
      },
      {
        label: "Phiếu trả thuốc",
        value: tasks.filter(
          (t) => t.type === "DRUG_RETURN" && t.status !== "COMPLETED",
        ).length,
        note: "Đang chờ dược xử lý",
        page: "returns",
      },
    ],
  };
  const trend = Array.from({ length: days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - days + 1 + i);
    const key = date.toLocaleDateString("en-CA");
    return {
      label: date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
      }),
      count: d.encounters.filter(
        (e) => new Date(e.createdAt).toLocaleDateString("en-CA") === key,
      ).length,
    };
  });
  const max = Math.max(1, ...trend.map((t) => t.count));
  const workload =
    workspace === "pharmacist"
      ? d.stock.map((s) => ({
          label: `${s.name} · ${s.warehouse}`,
          value: s.quantity,
        }))
      : ["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"].map((room) => ({
          label: room,
          value: active.filter((e) => e.room === room).length,
        }));
  const workloadMax = Math.max(1, ...workload.map((v) => v.value));
  const relevant =
    workspace === "nurse"
      ? active.filter((e) => e.bed || e.status === "ADMISSION_READY")
      : workspace === "cashier"
        ? active.filter((e) => unpaid.some((o) => o.encounterId === e.id))
        : workspace === "pharmacist"
          ? active.filter((e) =>
              prescriptions.some((p) => p.encounterId === e.id),
            )
          : workspace === "technician"
            ? active.filter((e) => pending.some((o) => o.encounterId === e.id))
            : active;
  const sorted = [...relevant].sort(
    (a, b) => Number(b.priority) - Number(a.priority) || a.id - b.id,
  );
  const events = [...d.audit].sort((a, b) => b.id - a.id).slice(0, 4);
  const iconSet = [
    <TeamOutlined />,
    <ClockCircleOutlined />,
    <MedicineBoxOutlined />,
    <WalletOutlined />,
  ];
  return (
    <div className="workspace-dashboard">
      <section className="workspace-hero">
        <div className="workspace-hero-copy">
          <span className="hero-kicker">
            <span /> HỆ THỐNG QUẢN LÝ BỆNH VIỆN
          </span>
          <h1>
            {workspace === "admin"
              ? "Một góc nhìn. Toàn bộ bệnh viện."
              : info.subtitle}
          </h1>
          <p>
            {workspace === "admin"
              ? "Nắm bắt hoạt động, kết nối các bộ phận và theo dõi từng hành trình chăm sóc."
              : `Chào bạn, đây là tổng quan công việc tại ${info.title.replace("Không gian ", "").toLowerCase()}.`}
          </p>
          <Button
            type="primary"
            size="large"
            onClick={() => onNavigate(info.tasks[0][0])}
          >
            {info.tasks[0][1]} <ArrowRightOutlined />
          </Button>
          <span className="hero-date">
            {new Date().toLocaleDateString("vi-VN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </span>
        </div>
        <HospitalScene />
      </section>
      <div className="metric-grid">
        {metrics[workspace].map((m, i) => (
          <button
            className={`metric-card metric-${i}`}
            key={m.label}
            onClick={() => onNavigate(m.page)}
          >
            <span className="metric-top">
              <span>{m.label}</span>
              <i>{iconSet[i]}</i>
            </span>
            <strong>{m.value}</strong>
            <span className="metric-bottom">
              {m.note}
              <ArrowRightOutlined />
            </span>
          </button>
        ))}
      </div>
      <div className="dashboard-middle">
        <Card
          className="activity-card"
          title={
            <span>
              <span className="card-kicker">HOẠT ĐỘNG KHÁM CHỮA BỆNH</span>Lượt
              tiếp nhận
            </span>
          }
          extra={
            <Segmented
              options={[
                { label: "7 ngày", value: 7 },
                { label: "14 ngày", value: 14 },
              ]}
              value={days}
              onChange={(v) => setDays(Number(v))}
            />
          }
        >
          <div className="chart-summary">
            <strong>{trend.reduce((s, t) => s + t.count, 0)}</strong>
            <span>đợt tiếp nhận trong {days} ngày gần nhất</span>
          </div>
          <div
            className="activity-chart"
            role="img"
            aria-label={trend
              .map((t) => `${t.label}: ${t.count} lượt`)
              .join(", ")}
          >
            {trend.map((t) => (
              <div className="activity-column" key={t.label}>
                <span>{t.count}</span>
                <div className="bar-track">
                  <div
                    style={{
                      height: `${(t.count / max) * 100}%`,
                      minHeight: t.count ? 5 : 0,
                    }}
                  />
                </div>
                <small>{t.label}</small>
              </div>
            ))}
          </div>
        </Card>
        <Card
          title={
            <span>
              <span className="card-kicker">PHÂN BỔ HIỆN TẠI</span>
              {workspace === "pharmacist"
                ? "Tồn kho thuốc"
                : "Người bệnh theo phòng"}
            </span>
          }
        >
          <div className="capacity-total">
            <span className="capacity-icon">
              <ExperimentOutlined />
            </span>
            <div>
              <strong>{workload.reduce((s, w) => s + w.value, 0)}</strong>
              <small>
                {workspace === "pharmacist"
                  ? "đơn vị tồn kho"
                  : "người bệnh đang phục vụ"}
              </small>
            </div>
          </div>
          <div className="capacity-list">
            {workload.map((w, i) => (
              <div className="capacity-item" key={w.label}>
                <div>
                  <span>{w.label}</span>
                  <b>{w.value}</b>
                </div>
                <div className={`capacity-track color-${i % 3}`}>
                  <span
                    style={{ width: `${(w.value / workloadMax) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="capacity-note">
            <CheckCircleOutlined /> Số liệu từ hồ sơ đang lưu trong hệ thống
          </div>
        </Card>
      </div>
      <section className="quick-section">
        <div className="section-heading">
          <div>
            <span className="card-kicker">KHÔNG GIAN CỦA BẠN</span>
            <h2>Truy cập nhanh</h2>
          </div>
          <span>{info.tasks.length} nhóm công việc</span>
        </div>
        <div className="quick-grid">
          {info.tasks.map(([key, label], i) => (
            <button key={key} onClick={() => onNavigate(key)}>
              <i>
                {
                  [
                    <MedicineBoxOutlined />,
                    <CalendarOutlined />,
                    <WalletOutlined />,
                    <TeamOutlined />,
                  ][i % 4]
                }
              </i>
              <span>
                <strong>{label}</strong>
                <small>Mở không gian nghiệp vụ</small>
              </span>
              <ArrowRightOutlined />
            </button>
          ))}
        </div>
      </section>
      <div className="dashboard-bottom">
        <Card
          title="Người bệnh cần xử lý"
          extra={<Tag>{relevant.length} đợt</Tag>}
        >
          <Table<Encounter>
            rowKey="id"
            dataSource={sorted}
            scroll={{ x: 560 }}
            pagination={{ pageSize: 5, size: "small" }}
            columns={[
              {
                title: "Người bệnh",
                render: (_, e) => (
                  <div className="table-person">
                    <span>
                      {e.patientName.trim().split(" ").pop()?.charAt(0)}
                    </span>
                    <div>
                      <strong>{e.patientName}</strong>
                      <small>
                        NB{String(e.patientId).padStart(5, "0")} · Đợt #{e.id}
                      </small>
                    </div>
                  </div>
                ),
              },
              { title: "Phòng khám", dataIndex: "room" },
              {
                title: "Trạng thái",
                render: (_, e) => (
                  <Tag
                    color={
                      e.status === "WAITING"
                        ? "orange"
                        : e.closed
                          ? "default"
                          : "cyan"
                    }
                  >
                    {labels[e.status] || e.status}
                  </Tag>
                ),
              },
              {
                title: "",
                render: (_, e) => (
                  <Button
                    size="small"
                    onClick={() =>
                      onOpen(
                        e.id,
                        workspace === "cashier"
                          ? "billing"
                          : workspace === "nurse"
                            ? "inpatient"
                            : workspace === "technician"
                              ? "orders"
                              : undefined,
                      )
                    }
                  >
                    Mở hồ sơ
                  </Button>
                ),
              },
            ]}
          />
        </Card>
        <Card title="Hoạt động gần đây" className="activity-feed">
          {events.length ? (
            events.map((a) => (
              <div className="feed-item" key={a.id}>
                <span className="feed-dot" />
                <div>
                  <strong>{a.action}</strong>
                  <small>
                    {a.actor} · {new Date(a.createdAt).toLocaleString("vi-VN")}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <Empty
              description="Chưa có hoạt động"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
