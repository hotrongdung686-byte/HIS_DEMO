import { useTheme } from "./ThemeProvider";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Empty, Select, Spin, Tag, Tooltip } from "antd";
import {
  BarChartOutlined,
  ExportOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  WalletOutlined,
  TeamOutlined,
  ExperimentOutlined,
} from "@ant-design/icons";
import { api, useAuth } from "./api";
import { money, type State } from "./types";

const RANGE_MS: Record<string, number> = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
};

function inRange(iso: string | undefined, range: string) {
  if (range === "all" || !iso) return true;
  const ms = RANGE_MS[range];
  if (!ms) return true;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) || Date.now() - ts <= ms;
}

function LiveHisCharts({ data, range }: { data: State; range: string }) {
  const encounters = data.encounters.filter((e) => inRange(e.createdAt, range));
  const encounterIds = new Set(encounters.map((e) => e.id));
  const orders = data.orders.filter(
    (o) => o.status !== "CANCELLED" && encounterIds.has(o.encounterId),
  );
  const receipts = data.receipts.filter(
    (r) => r.amount > 0 && inRange(r.createdAt, range),
  );

  // 1. Visits by room
  const rooms = ["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"];
  const roomStats = rooms.map((room) => {
    const list = encounters.filter((e) => e.room === room);
    return {
      room,
      total: list.length,
      waiting: list.filter((e) => e.status === "WAITING").length,
      active: list.filter((e) => !e.closed && e.status !== "WAITING").length,
      closed: list.filter((e) => e.closed).length,
    };
  });
  const maxRoom = Math.max(1, ...roomStats.map((r) => r.total));

  // 2. Revenue by payment method
  const methods = [
    { key: "CASH", label: "Tiền mặt", color: "#2563eb" },
    { key: "BANK", label: "Chuyển khoản", color: "#0d9488" },
    { key: "VNPAY", label: "VNPay", color: "#7c3aed" },
    { key: "MOMO", label: "MoMo", color: "#db2777" },
  ];
  const methodStats = methods.map((m) => ({
    ...m,
    amount: receipts
      .filter((r) => (r.method || "").toUpperCase() === m.key)
      .reduce((s, r) => s + r.amount, 0),
  }));
  const totalRevenue = methodStats.reduce((s, m) => s + m.amount, 0);
  const maxMethod = Math.max(1, ...methodStats.map((m) => m.amount));

  // 3. Clinical orders completion donut
  const completedOrders = orders.filter((o) => o.status === "COMPLETED").length;
  const processingOrders = orders.filter((o) =>
    ["SAMPLE_COLLECTED", "PROCESSING"].includes(o.status),
  ).length;
  const orderedOrders = orders.filter((o) => o.status === "ORDERED").length;
  const totalOrders = orders.length;
  const completedPct = totalOrders
    ? Math.round((completedOrders / totalOrders) * 100)
    : 0;
  const processingPct = totalOrders
    ? Math.round((processingOrders / totalOrders) * 100)
    : 0;

  // 4. Payer & care-type split
  const bhytCount = encounters.filter((e) => e.payer === "BHYT").length;
  const selfCount = encounters.length - bhytCount;
  const inpatientCount = encounters.filter((e) => !!e.bed).length;
  const outpatientCount = encounters.length - inpatientCount;

  return (
    <div className="live-charts-grid">
      <div className="live-chart-card">
        <div className="live-chart-head">
          <span>
            <TeamOutlined /> Lượt khám theo phòng / khoa
          </span>
          <strong>{encounters.length} lượt</strong>
        </div>
        {encounters.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có dữ liệu trong khoảng thời gian này"
          />
        ) : (
          <div className="live-bar-list">
            {roomStats.map((r) => (
              <div className="live-bar-row" key={r.room}>
                <div className="live-bar-label">
                  <span>{r.room}</span>
                  <b>{r.total}</b>
                </div>
                <div className="live-bar-track">
                  <div
                    className="live-bar-fill fill-blue"
                    style={{ width: `${Math.round((r.total / maxRoom) * 100)}%` }}
                  />
                </div>
                <small>
                  Chờ: {r.waiting} · Đang xử lý: {r.active} · Xong: {r.closed}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="live-chart-card">
        <div className="live-chart-head">
          <span>
            <WalletOutlined /> Thực thu theo phương thức
          </span>
          <strong>{money(totalRevenue)}</strong>
        </div>
        {totalRevenue === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có giao dịch thu trong khoảng thời gian này"
          />
        ) : (
          <div className="live-bar-list">
            {methodStats.map((m) => (
              <div className="live-bar-row" key={m.key}>
                <div className="live-bar-label">
                  <span>{m.label}</span>
                  <b>{money(m.amount)}</b>
                </div>
                <div className="live-bar-track">
                  <div
                    className="live-bar-fill"
                    style={{
                      width: `${Math.round((m.amount / maxMethod) * 100)}%`,
                      background: m.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="live-chart-card">
        <div className="live-chart-head">
          <span>
            <ExperimentOutlined /> Tiến độ dịch vụ & cận lâm sàng
          </span>
          <strong>{totalOrders} chỉ định</strong>
        </div>
        {totalOrders === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có chỉ định dịch vụ trong khoảng thời gian này"
          />
        ) : (
          <div className="live-donut-wrap">
            <div
              className="live-donut"
              style={{
                background: `conic-gradient(#0d9488 0% ${completedPct}%, #f59e0b ${completedPct}% ${completedPct + processingPct}%, #3b82f6 ${completedPct + processingPct}% 100%)`,
              }}
            >
              <div className="live-donut-hole">
                <b>{completedPct}%</b>
                <small>Hoàn tất</small>
              </div>
            </div>
            <div className="live-legend">
              <div>
                <i style={{ background: "#0d9488" }} />
                <span>Hoàn tất</span>
                <b>{completedOrders}</b>
              </div>
              <div>
                <i style={{ background: "#f59e0b" }} />
                <span>Đang thực hiện</span>
                <b>{processingOrders}</b>
              </div>
              <div>
                <i style={{ background: "#3b82f6" }} />
                <span>Chờ thực hiện</span>
                <b>{orderedOrders}</b>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="live-chart-card">
        <div className="live-chart-head">
          <span>
            <CheckCircleOutlined /> Cơ cấu đối tượng & điều trị
          </span>
          <strong>{encounters.length} hồ sơ</strong>
        </div>
        {encounters.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có dữ liệu trong khoảng thời gian này"
          />
        ) : (
          <div className="live-bar-list">
            <div className="live-bar-row">
              <div className="live-bar-label">
                <span>BHYT mô phỏng vs Tự chi trả</span>
                <b>
                  {bhytCount} / {selfCount}
                </b>
              </div>
              <div className="live-split-track">
                <div
                  style={{
                    width: `${Math.round((bhytCount / encounters.length) * 100)}%`,
                    background: "#0d9488",
                  }}
                />
                <div
                  style={{
                    width: `${Math.round((selfCount / encounters.length) * 100)}%`,
                    background: "#6366f1",
                  }}
                />
              </div>
              <small>
                BHYT: {Math.round((bhytCount / encounters.length) * 100)}% · Tự
                chi trả: {Math.round((selfCount / encounters.length) * 100)}%
              </small>
            </div>
            <div className="live-bar-row">
              <div className="live-bar-label">
                <span>Ngoại trú vs Nội trú</span>
                <b>
                  {outpatientCount} / {inpatientCount}
                </b>
              </div>
              <div className="live-split-track">
                <div
                  style={{
                    width: `${Math.round((outpatientCount / encounters.length) * 100)}%`,
                    background: "#2563eb",
                  }}
                />
                <div
                  style={{
                    width: `${Math.round((inpatientCount / encounters.length) * 100)}%`,
                    background: "#f59e0b",
                  }}
                />
              </div>
              <small>
                Ngoại trú:{" "}
                {Math.round((outpatientCount / encounters.length) * 100)}% · Nội
                trú: {Math.round((inpatientCount / encounters.length) * 100)}%
              </small>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GrafanaDashboard() {
  const { mode } = useTheme();
  const username = useAuth((s) => s.username);
  const [range, setRange] = useState("24h");
  const [revision, setRevision] = useState(0);
  const session = useQuery({
    queryKey: ["grafana-session", username],
    queryFn: () =>
      api<{ url: string; refreshSeconds: number }>(
        "/analytics/session",
        "POST",
      ),
    refetchInterval: 300000,
    staleTime: 240000,
    retry: false,
  });
  const liveState = useQuery({
    queryKey: ["state", username],
    queryFn: () => api<State>("/state"),
    enabled: !!username && session.isError,
    refetchInterval: 15000,
  });
  const grafanaRange = range === "all" ? "24h" : range;
  const url =
    session.data?.url +
    `?orgId=1&from=now-${grafanaRange}&to=now&refresh=10s&theme=${mode}&kiosk&revision=${revision}`;
  return (
    <section className="grafana-section" aria-label="Biểu đồ vận hành bệnh viện">
      <div className="grafana-heading">
        <div>
          <span className="eyebrow">
            <BarChartOutlined /> TRUNG TÂM ĐIỀU HÀNH
          </span>
          <h2>Nhịp hoạt động bệnh viện</h2>
          <p>
            {session.isError
              ? "Số liệu trực tiếp từ cơ sở dữ liệu HIS · tự làm mới mỗi 15 giây"
              : "Số liệu từ HIS qua Grafana · biểu đồ tự làm mới mỗi 10 giây"}
          </p>
        </div>
        <div className="grafana-controls">
          {session.isError ? (
            <Tooltip title="Môi trường hiện tại không chạy máy chủ Grafana riêng; đang hiển thị biểu đồ thời gian thực trực tiếp từ HIS.">
              <Tag color="cyan">Biểu đồ trực tiếp HIS</Tag>
            </Tooltip>
          ) : (
            <Tag color="blue">Grafana</Tag>
          )}
          <Select
            aria-label="Khoảng thời gian biểu đồ"
            value={range}
            onChange={setRange}
            options={[
              { value: "1h", label: "1 giờ qua" },
              { value: "6h", label: "6 giờ qua" },
              { value: "24h", label: "24 giờ qua" },
              { value: "all", label: "Toàn bộ" },
            ]}
          />
          <Button
            icon={<ReloadOutlined />}
            aria-label="Tải lại biểu đồ"
            onClick={async () => {
              await Promise.all([session.refetch(), liveState.refetch()]);
              setRevision((v) => v + 1);
            }}
          />
          {session.data && (
            <Button
              icon={<ExportOutlined />}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Mở rộng
            </Button>
          )}
        </div>
      </div>
      {session.isPending ? (
        <div className="grafana-loading">
          <Spin tip="Đang tải biểu đồ vận hành" />
        </div>
      ) : session.isError ? (
        liveState.data ? (
          <LiveHisCharts data={liveState.data} range={range} />
        ) : (
          <div className="grafana-loading">
            <Spin tip="Đang đồng bộ số liệu HIS" />
          </div>
        )
      ) : (
        <iframe
          key={revision}
          title="Grafana — vận hành HIS theo thời gian thực"
          src={url}
          className="grafana-frame"
        />
      )}
      <p className="grafana-footnote">
        {session.isError
          ? "Hiển thị chỉ số tổng hợp trực tiếp từ HIS (không chứa định danh người bệnh). Khi triển khai kèm Docker Grafana, biểu đồ Grafana sẽ tự động kết nối."
          : "Chỉ số tổng hợp, không đưa thông tin định danh người bệnh vào Grafana. Xem “Độ trễ dữ liệu” trong biểu đồ để kiểm tra thời điểm cập nhật."}
      </p>
    </section>
  );
}
