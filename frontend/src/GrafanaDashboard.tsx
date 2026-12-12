import { useTheme } from "./ThemeProvider";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Select, Spin, Tooltip } from "antd";
import { ExportOutlined, ReloadOutlined } from "@ant-design/icons";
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

  // 1. Visits by room (sorted for ranked breakdown)
  const rooms = ["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"];
  const roomStats = rooms
    .map((room) => {
      const list = encounters.filter((e) => e.room === room);
      return {
        room,
        total: list.length,
        waiting: list.filter((e) => e.status === "WAITING").length,
        active: list.filter((e) => !e.closed && e.status !== "WAITING").length,
        closed: list.filter((e) => e.closed).length,
      };
    })
    .sort((a, b) => b.total - a.total);
  const maxRoom = Math.max(1, ...roomStats.map((r) => r.total));

  // 2. Revenue by payment method
  const methods = [
    { key: "CASH", label: "Tiền mặt" },
    { key: "BANK", label: "Chuyển khoản" },
    { key: "VNPAY", label: "VNPay" },
    { key: "MOMO", label: "MoMo" },
  ];
  const methodStats = methods
    .map((m) => ({
      ...m,
      amount: receipts
        .filter((r) => (r.method || "").toUpperCase() === m.key)
        .reduce((s, r) => s + r.amount, 0),
    }))
    .sort((a, b) => b.amount - a.amount);
  const totalRevenue = methodStats.reduce((s, m) => s + m.amount, 0);
  const maxMethod = Math.max(1, ...methodStats.map((m) => m.amount));

  // 3. Clinical funnel data for the 2/3 Hero Visualization
  const completedOrders = orders.filter((o) => o.status === "COMPLETED").length;
  const bhytCount = encounters.filter((e) => e.payer === "BHYT").length;
  const paidOrders = orders.filter((o) => !!o.receiptId).length;
  const dispensedRx = data.prescriptions.filter(
    (p) => encounterIds.has(p.encounterId) && p.status === "DISPENSED",
  ).length;

  const series = [
    { label: "Tiếp nhận", value: encounters.length, secondary: bhytCount },
    {
      label: "Đang khám",
      value: encounters.filter((e) => !e.closed).length,
      secondary: encounters.filter((e) => !!e.bed).length,
    },
    { label: "Chỉ định CLS", value: orders.length, secondary: completedOrders },
    { label: "Đã thu phí", value: paidOrders, secondary: receipts.length },
    {
      label: "Cấp thuốc",
      value: data.prescriptions.filter((p) => encounterIds.has(p.encounterId))
        .length,
      secondary: dispensedRx,
    },
    {
      label: "Hoàn tất",
      value: encounters.filter((e) => e.closed).length,
      secondary: encounters.filter((e) => e.archived).length,
    },
  ];

  const maxY = Math.max(4, ...series.map((s) => Math.max(s.value, s.secondary)));
  const chartW = 640;
  const chartH = 220;
  const padL = 36;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const stepX = plotW / (series.length - 1);

  const pts = series.map((s, i) => ({
    x: padL + i * stepX,
    y: padT + plotH - (s.value / maxY) * plotH,
    y2: padT + plotH - (s.secondary / maxY) * plotH,
    ...s,
  }));

  const smoothPath = (points: { x: number; y: number }[]) =>
    points.reduce((acc, p, i, arr) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = arr[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    }, "");

  const leadLine = smoothPath(pts);
  const leadArea = `${leadLine} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`;
  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="analytics-asymmetric">
      {/* Left 2/3 — Dominant Bespoke Clinical Operations Chart */}
      <div className="hero-chart-panel">
        <div className="hero-chart-header">
          <div>
            <div className="hero-chart-title">
              Thực thu viện phí & lưu lượng xử lý
            </div>
            <div className="hero-chart-figure">{money(totalRevenue)}</div>
            <div className="hero-chart-sub">
              {encounters.length} đợt khám · {completedOrders}/{orders.length}{" "}
              dịch vụ hoàn tất · {bhytCount} lượt BHYT
            </div>
          </div>
          <div className="hero-chart-legend">
            <span>
              <i style={{ background: "var(--accent)" }} /> Tổng phát sinh
            </span>
            <span>
              <i style={{ background: "var(--warm-accent)" }} /> Đã hoàn tất /
              BHYT
            </span>
          </div>
        </div>

        <div className="hero-svg-wrap">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Biểu đồ lưu lượng xử lý theo từng chặng khám chữa bệnh"
          >
            <defs>
              <linearGradient id="hisLeadFade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Quiet hairline grid */}
            {gridTicks.map((t) => {
              const y = padT + plotH * (1 - t);
              const val = Math.round(maxY * t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    stroke="var(--border)"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10.5"
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Warm ochre comparison bars */}
            {pts.map((p) => {
              const barH = Math.max(2, padT + plotH - p.y2);
              return (
                <rect
                  key={p.label}
                  x={p.x - 10}
                  y={p.y2}
                  width="20"
                  height={barH}
                  rx="3"
                  fill="var(--warm-accent)"
                  fillOpacity="0.32"
                />
              );
            })}

            {/* Lead surgical-teal curve & subtle tint */}
            <path d={leadArea} fill="url(#hisLeadFade)" />
            <path
              d={leadLine}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Data nodes & mono x-axis labels */}
            {pts.map((p) => (
              <g key={p.label}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="3.5"
                  fill="var(--surface)"
                  stroke="var(--accent)"
                  strokeWidth="2"
                />
                <text
                  x={p.x}
                  y={chartH - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Right 1/3 — Quiet Ranked Lists (Rooms & Payment Methods) */}
      <div className="breakdown-stack">
        <div className="breakdown-card">
          <div className="breakdown-head">
            <span>Lượt khám theo phòng</span>
            <strong>{encounters.length} lượt</strong>
          </div>
          <div className="live-bar-list">
            {roomStats.map((r, idx) => (
              <div className="live-bar-row" key={r.room}>
                <div className="live-bar-label">
                  <span>{r.room}</span>
                  <b>{r.total}</b>
                </div>
                <div className="live-bar-track">
                  <div
                    className={`live-bar-fill${idx === 0 && r.total > 0 ? " lead" : ""}`}
                    style={{
                      width: `${Math.round((r.total / maxRoom) * 100)}%`,
                    }}
                  />
                </div>
                <small>
                  Chờ {r.waiting} · Xử lý {r.active} · Xong {r.closed}
                </small>
              </div>
            ))}
          </div>
        </div>

        <div className="breakdown-card">
          <div className="breakdown-head">
            <span>Thực thu theo phương thức</span>
            <strong>{money(totalRevenue)}</strong>
          </div>
          <div className="live-bar-list">
            {methodStats.map((m, idx) => (
              <div className="live-bar-row" key={m.key}>
                <div className="live-bar-label">
                  <span>{m.label}</span>
                  <b>{money(m.amount)}</b>
                </div>
                <div className="live-bar-track">
                  <div
                    className={`live-bar-fill${idx === 0 && m.amount > 0 ? " warm" : ""}`}
                    style={{
                      width: `${Math.round((m.amount / maxMethod) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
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
    refetchInterval: 60000,
  });
  const grafanaRange = range === "all" ? "24h" : range;
  const url =
    session.data?.url +
    `?orgId=1&from=now-${grafanaRange}&to=now&refresh=10s&theme=${mode}&kiosk&revision=${revision}`;

  return (
    <section
      className="grafana-section"
      aria-label="Biểu đồ vận hành bệnh viện"
    >
      <div className="grafana-heading">
        <div>
          <h2>Nhịp hoạt động bệnh viện</h2>
          <p>
            {session.isError
              ? "Số liệu tổng hợp trực tiếp từ cơ sở dữ liệu HIS"
              : "Số liệu trực tiếp từ HIS qua Grafana · tự làm mới mỗi 10 giây"}
          </p>
        </div>
        <div className="grafana-controls">
          <Tooltip
            title={
              session.isError
                ? "Đang hiển thị biểu đồ thời gian thực trực tiếp từ HIS."
                : "Kết nối trực tiếp máy chủ Grafana."
            }
          >
            <span className="grafana-source-meta">
              {session.isError ? "HIS Live" : "Grafana"}
            </span>
          </Tooltip>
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
          ? "Chỉ số tổng hợp không chứa định danh người bệnh. Khi triển khai kèm Grafana, bảng điều khiển giám sát sẽ tự động kết nối."
          : "Chỉ số tổng hợp, không đưa thông tin định danh người bệnh vào Grafana."}
      </p>
    </section>
  );
}
