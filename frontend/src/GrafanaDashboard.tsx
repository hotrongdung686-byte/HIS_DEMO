import { useTheme } from "./ThemeProvider";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Select, Spin, Tag } from "antd";
import {
  BarChartOutlined,
  ExportOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { api, useAuth } from "./api";

export default function GrafanaDashboard() {
  const { mode } = useTheme();
  const username = useAuth((s) => s.username);
  const [range, setRange] = useState("1h");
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
  const url =
    session.data?.url +
    `?orgId=1&from=now-${range}&to=now&refresh=10s&theme=${mode}&kiosk&revision=${revision}`;
  return (
    <section className="grafana-section" aria-label="Biểu đồ vận hành Grafana">
      <div className="grafana-heading">
        <div>
          <span className="eyebrow">
            <BarChartOutlined /> TRUNG TÂM ĐIỀU HÀNH
          </span>
          <h2>Nhịp hoạt động bệnh viện</h2>
          <p>Số liệu từ HIS · biểu đồ tự làm mới mỗi 10 giây</p>
        </div>
        <div className="grafana-controls">
          <Tag color="blue">Grafana</Tag>
          <Select
            aria-label="Khoảng thời gian biểu đồ"
            value={range}
            onChange={setRange}
            options={[
              { value: "1h", label: "1 giờ qua" },
              { value: "6h", label: "6 giờ qua" },
              { value: "24h", label: "24 giờ qua" },
            ]}
          />
          <Button
            icon={<ReloadOutlined />}
            aria-label="Tải lại biểu đồ"
            onClick={async () => {
              await session.refetch();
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
          <Spin tip="Đang kết nối biểu đồ" />
        </div>
      ) : session.isError ? (
        <Alert
          type="warning"
          showIcon
          message="Chưa tải được biểu đồ"
          description={session.error.message}
          action={<Button onClick={() => session.refetch()}>Thử lại</Button>}
        />
      ) : (
        <iframe
          key={revision}
          title="Grafana — vận hành HIS theo thời gian thực"
          src={url}
          className="grafana-frame"
        />
      )}
      <p className="grafana-footnote">
        Chỉ số tổng hợp, không đưa thông tin định danh người bệnh vào Grafana.
        Xem “Độ trễ dữ liệu” trong biểu đồ để kiểm tra thời điểm cập nhật.
      </p>
    </section>
  );
}
