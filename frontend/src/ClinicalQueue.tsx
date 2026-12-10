import { useMemo, useState } from "react";
import { Button, Empty, Input, Select, Segmented, Tag } from "antd";
import {
  SearchOutlined,
  ArrowRightOutlined,
  FileTextOutlined,
  MedicineBoxOutlined,
  ExperimentOutlined,
  WalletOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import type { Encounter, State } from "./types";
import { labels, money } from "./types";
import type { Workspace } from "./workspaces";
import VisitProgress from "./VisitProgress";
import { visitWork } from "./workflow-utils";

const normalized = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase();
const config = {
  doctor: {
    title: "Khám & bệnh án",
    description:
      "Chọn người bệnh trong hàng đợi để xem thông tin và tiếp tục khám.",
    action: "Mở bệnh án",
    tab: "exam",
  },
  cashier: {
    title: "Thu ngân & BHYT",
    description:
      "Đối chiếu dịch vụ, số dư tạm ứng và chứng từ theo từng đợt khám.",
    action: "Mở thanh toán",
    tab: "billing",
  },
  nurse: {
    title: "Chăm sóc tại khoa",
    description: "Theo dõi người bệnh, giường và các y lệnh cần thực hiện.",
    action: "Mở hồ sơ chăm sóc",
    tab: "inpatient",
  },
  technician: {
    title: "Thực hiện cận lâm sàng",
    description: "Xem chỉ định và kết quả theo từng người bệnh.",
    action: "Mở chỉ định",
    tab: "orders",
  },
  pharmacist: {
    title: "Cấp phát thuốc",
    description: "Tra cứu đơn thuốc và đối chiếu thông tin trước khi cấp phát.",
    action: "Mở đơn thuốc",
    tab: "prescriptions",
  },
  admin: {
    title: "Khám & bệnh án",
    description: "Tra cứu hàng đợi và hồ sơ các đợt khám.",
    action: "Mở bệnh án",
    tab: "exam",
  },
  reception: {
    title: "Hồ sơ người bệnh",
    description: "Tra cứu thông tin người bệnh và tình trạng đợt khám.",
    action: "Mở hồ sơ",
    tab: "inpatient",
  },
};
export default function ClinicalQueue({
  data: d,
  workspace,
  onOpen,
  onCall,
}: {
  data: State;
  workspace: Workspace;
  onOpen: (id: number, tab?: string) => void;
  onCall?: (id: number) => Promise<boolean>;
}) {
  const [search, setSearch] = useState(""),
    [room, setRoom] = useState("ALL"),
    [filter, setFilter] = useState("TODO"),
    [selected, setSelected] = useState<number | null>(null),
    [calling, setCalling] = useState(false);
  const ui = config[workspace];
  const base = useMemo(
    () =>
      [...d.encounters]
        .filter((e) =>
          workspace === "nurse"
            ? e.bed || e.status === "ADMISSION_READY"
            : workspace === "technician"
              ? d.orders.some(
                  (o) => o.encounterId === e.id && o.kind !== "EXAM",
                )
              : workspace === "pharmacist"
                ? d.prescriptions.some((p) => p.encounterId === e.id)
                : true,
        )
        .sort((a, b) => Number(b.priority) - Number(a.priority) || a.id - b.id),
    [d, workspace],
  );
  const open = base.filter((e) => !e.closed);
  const needsWork = (e: Encounter) => {
    if (e.closed) return false;
    const work = visitWork(d, e);
    if (workspace === "doctor") return ["WAITING", "CALLED"].includes(e.status);
    if (workspace === "technician") return work.pendingTests.length > 0;
    if (workspace === "pharmacist") return work.pendingDrugs.length > 0;
    return true;
  };
  const matching = base.filter(
    (e) =>
      (filter === "ALL" ||
        (filter === "TODO" && needsWork(e)) ||
        (filter === "OPEN" && !e.closed) ||
        (filter === "PRIORITY" && !e.closed && e.priority)) &&
      (room === "ALL" || e.room === room) &&
      normalized(
        `${e.patientName} NB${String(e.patientId).padStart(5, "0")} NB${e.patientId} ${e.id}`,
      ).includes(normalized(search)),
  );
  const chosen = matching.find((e) => e.id === selected) || matching[0];
  const patient = d.patients.find((p) => p.id === chosen?.patientId);
  const orders = d.orders.filter(
    (o) => o.encounterId === chosen?.id && o.status !== "CANCELLED",
  );
  const unpaid = orders.filter((o) => !o.receiptId);
  const prescriptions = d.prescriptions.filter(
    (p) => p.encounterId === chosen?.id,
  );
  const badge = (e: Encounter) => (
    <Tag
      color={
        e.closed
          ? "default"
          : e.status === "WAITING"
            ? "gold"
            : e.status === "CALLED"
              ? "blue"
              : "cyan"
      }
    >
      {labels[e.status] || e.status}
    </Tag>
  );
  const pending = orders.filter(
    (o) => o.kind !== "EXAM" && o.status !== "COMPLETED",
  );
  return (
    <section className="clinical-workspace">
      <div className="care-page-heading">
        <div>
          <h1>{ui.title}</h1>
          <p>{ui.description}</p>
        </div>
        <div className="care-counts">
          <span>
            <b>{open.length}</b> đang phục vụ
          </span>
          <span>
            <b>{open.filter((e) => e.status === "WAITING").length}</b> chờ khám
          </span>
        </div>
      </div>
      <div className="clinical-split">
        <aside
          className="clinical-queue-panel"
          aria-label="Danh sách người bệnh"
        >
          <div className="queue-tools">
            <div className="queue-title">
              <h2>Danh sách người bệnh</h2>
              <span>{matching.length}</span>
            </div>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              aria-label="Tìm trong hàng đợi"
              placeholder="Tên, mã người bệnh, mã đợt…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              aria-label="Lọc phòng khám"
              value={room}
              onChange={setRoom}
              options={[
                { value: "ALL", label: "Tất cả phòng khám" },
                ...Array.from(new Set(base.map((e) => e.room))).map((r) => ({
                  value: r,
                  label: r,
                })),
              ]}
            />
            <Segmented
              block
              value={filter}
              onChange={(v) => setFilter(String(v))}
              options={[
                { value: "TODO", label: "Cần xử lý" },
                { value: "OPEN", label: "Đang phục vụ" },
                { value: "ALL", label: "Tất cả" },
              ]}
            />
          </div>
          <div className="queue-list">
            {matching.length ? (
              matching.map((e, i) => (
                <button
                  className={
                    chosen?.id === e.id
                      ? "queue-person selected"
                      : "queue-person"
                  }
                  key={e.id}
                  aria-pressed={chosen?.id === e.id}
                  onClick={() => setSelected(e.id)}
                  onKeyDown={(ev) => {
                    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
                      ev.preventDefault();
                      const next =
                        matching[i + (ev.key === "ArrowDown" ? 1 : -1)];
                      if (next) {
                        setSelected(next.id);
                        (
                          ev.currentTarget.parentElement?.children[
                            i + (ev.key === "ArrowDown" ? 1 : -1)
                          ] as HTMLButtonElement
                        )?.focus();
                      }
                    }
                  }}
                >
                  <div className="queue-person-top">
                    <span className="queue-number">
                      {String(e.id).padStart(3, "0")}
                    </span>
                    <strong>{e.patientName}</strong>
                    {e.priority && (
                      <span className="priority-indicator">Ưu tiên</span>
                    )}
                  </div>
                  <div className="queue-person-id">
                    NB{String(e.patientId).padStart(5, "0")} · {e.room}
                  </div>
                  <div className="queue-person-bottom">
                    {badge(e)}
                    <span>
                      {new Date(e.createdAt).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có hồ sơ phù hợp"
              />
            )}
          </div>
          <div className="queue-footnote">
            Dùng ↑ ↓ khi chọn danh sách để đổi người bệnh
          </div>
        </aside>
        <div
          className="clinical-preview"
          aria-label="Thông tin người bệnh được chọn"
        >
          {chosen ? (
            <>
              <header className="selected-patient-header">
                <div className="selected-person">
                  <span className="care-avatar">
                    {chosen.patientName.trim().split(" ").pop()?.charAt(0)}
                  </span>
                  <div>
                    <div className="selected-person-id">
                      NB{String(chosen.patientId).padStart(5, "0")} · Đợt khám #
                      {chosen.id}
                    </div>
                    <h2>{chosen.patientName}</h2>
                    <p>
                      {patient?.sex || "Chưa có giới tính"} · Sinh năm{" "}
                      {patient?.birthYear || "—"} ·{" "}
                      {chosen.payer === "BHYT" ? "Bảo hiểm y tế" : "Dịch vụ"}
                    </p>
                  </div>
                </div>
                <div>
                  {badge(chosen)}
                  {chosen.priority && (
                    <Tag color="orange">Người bệnh ưu tiên</Tag>
                  )}
                </div>
              </header>
              <div className="clinical-actionbar">
                <div>
                  <ClockCircleOutlined /> Tiếp nhận{" "}
                  {new Date(chosen.createdAt).toLocaleString("vi-VN")}
                </div>
                <div>
                  {onCall && chosen.status === "WAITING" && !chosen.closed && (
                    <Button
                      type="primary"
                      loading={calling}
                      onClick={async () => {
                        setCalling(true);
                        try {
                          if (await onCall(chosen.id))
                            onOpen(chosen.id, ui.tab);
                        } finally {
                          setCalling(false);
                        }
                      }}
                    >
                      Gọi & mở bệnh án
                    </Button>
                  )}
                  <Button
                    type={
                      onCall && chosen.status === "WAITING" && !chosen.closed
                        ? "default"
                        : "primary"
                    }
                    icon={<ArrowRightOutlined />}
                    onClick={() => onOpen(chosen.id, ui.tab)}
                  >
                    {ui.action}
                  </Button>
                </div>
              </div>
              <VisitProgress
                data={d}
                encounter={chosen}
                onOpen={(tab) => onOpen(chosen.id, tab)}
                tabs={
                  workspace === "doctor"
                    ? ["exam", "orders", "prescriptions"]
                    : workspace === "technician"
                      ? ["orders"]
                      : workspace === "pharmacist"
                        ? ["prescriptions"]
                        : ["exam", "orders"]
                }
              />
              <div className="clinical-preview-body">
                <div className="clinical-notice">
                  <span>Dị ứng đã ghi nhận</span>
                  <strong>
                    {patient?.allergy ||
                      "Chưa ghi nhận — cần khai thác khi khám"}
                  </strong>
                </div>
                <div className="preview-section">
                  <h3>Thông tin đợt khám</h3>
                  <dl className="preview-facts">
                    <div>
                      <dt>Lý do đến khám</dt>
                      <dd>
                        {chosen.reason ||
                          chosen.clinicalNote ||
                          "Chưa ghi nhận"}
                      </dd>
                    </div>
                    <div>
                      <dt>Chẩn đoán</dt>
                      <dd>{chosen.diagnosis || "Chưa có chẩn đoán"}</dd>
                    </div>
                    <div>
                      <dt>Phòng / khoa / giường</dt>
                      <dd>
                        {[chosen.room, chosen.department, chosen.bed]
                          .filter(Boolean)
                          .join(" · ")}
                      </dd>
                    </div>
                    <div>
                      <dt>Sinh hiệu</dt>
                      <dd>{chosen.vitals || "Chưa ghi nhận"}</dd>
                    </div>
                  </dl>
                </div>
                <div className="preview-shortcuts">
                  {[
                    {
                      tab: "orders",
                      icon: <ExperimentOutlined />,
                      label: "Dịch vụ & kết quả",
                      value: `${orders.length} chỉ định · ${pending.length} đang xử lý`,
                    },
                    {
                      tab: "prescriptions",
                      icon: <MedicineBoxOutlined />,
                      label: "Đơn thuốc",
                      value: `${prescriptions.length} thuốc trong đợt`,
                    },
                    {
                      tab: "billing",
                      icon: <WalletOutlined />,
                      label: "Chi phí chưa thu",
                      value: money(
                        unpaid.reduce(
                          (s, o) => s + o.price - o.insuranceAmount,
                          0,
                        ),
                      ),
                    },
                  ]
                    .filter((x) =>
                      workspace === "cashier"
                        ? x.tab !== "prescriptions"
                        : workspace === "doctor" || workspace === "nurse"
                          ? x.tab !== "billing"
                          : workspace === "technician"
                            ? x.tab === "orders"
                            : workspace === "pharmacist"
                              ? x.tab === "prescriptions"
                              : true,
                    )
                    .map((x) => (
                      <button
                        key={x.tab}
                        onClick={() => onOpen(chosen.id, x.tab)}
                      >
                        <span>{x.icon}</span>
                        <div>
                          <strong>{x.label}</strong>
                          <small>{x.value}</small>
                        </div>
                        <ArrowRightOutlined />
                      </button>
                    ))}
                </div>
                <div className="preview-section">
                  <h3>
                    <FileTextOutlined /> Thông tin bàn giao
                  </h3>
                  <p className="clinical-handoff">
                    {chosen.receptionNote ||
                      chosen.progress?.split("\n")[0] ||
                      "Chưa có ghi chú bàn giao cho đợt khám này."}
                  </p>
                </div>
                <div className="clinical-preview-footer">
                  Hồ sơ hiển thị theo đợt khám. Mở hồ sơ để ghi nhận và thực
                  hiện nghiệp vụ.
                </div>
              </div>
            </>
          ) : (
            <div className="clinical-empty">
              <Empty description="Chọn người bệnh để bắt đầu" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
