import { Button, Tag } from "antd";
import {
  ExperimentOutlined,
  FileTextOutlined,
  MedicineBoxOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import type { Encounter, State } from "./types";
import { visitWork } from "./workflow-utils";

export default function VisitProgress({
  data,
  encounter,
  onOpen,
  tabs,
}: {
  data: State;
  encounter: Encounter;
  onOpen: (tab: string) => void;
  tabs: string[];
}) {
  const work = visitWork(data, encounter);
  const items = [
    {
      tab: "exam",
      icon: <FileTextOutlined />,
      title: "Khám bệnh",
      text: encounter.diagnosis ? "Đã ghi kết luận" : "Chưa ghi kết luận",
      count: !encounter.diagnosis,
    },
    {
      tab: "orders",
      icon: <ExperimentOutlined />,
      title: "Cận lâm sàng",
      text: work.pendingTests.length
        ? `${work.pendingTests.length} đang chờ · ${work.completedTests.length} có kết quả`
        : work.completedTests.length
          ? `${work.completedTests.length} có kết quả`
          : "Chưa có chỉ định",
      count: work.pendingTests.length > 0,
    },
    {
      tab: "billing",
      icon: <WalletOutlined />,
      title: "Viện phí",
      text: work.unpaid.length
        ? `${work.unpaid.length} dịch vụ chưa quyết toán`
        : "Không còn dịch vụ chờ thu",
      count: work.unpaid.length > 0,
    },
    {
      tab: "prescriptions",
      icon: <MedicineBoxOutlined />,
      title: "Thuốc & vật tư",
      text: work.pendingDrugs.length
        ? `${work.pendingDrugs.length} đơn chờ cấp`
        : "Không có đơn chờ cấp",
      count: work.pendingDrugs.length > 0,
    },
  ];
  return (
    <nav className="visit-progress" aria-label="Tiến độ đợt khám">
      {items
        .filter((item) => tabs.includes(item.tab))
        .map((item) => (
          <Button key={item.tab} onClick={() => onOpen(item.tab)}>
            <span className="visit-progress-head">
              {item.icon}
              <strong>{item.title}</strong>
            </span>
            <span>{item.text}</span>
            {item.count && !encounter.closed && (
              <Tag color="gold">Cần xử lý</Tag>
            )}
          </Button>
        ))}
    </nav>
  );
}
