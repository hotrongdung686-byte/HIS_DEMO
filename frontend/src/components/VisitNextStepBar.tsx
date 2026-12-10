import { Button } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import type { Encounter, State } from "../types";
import type { Workspace } from "../workspaces";
import { visitWork } from "../workflow-utils";

export default function VisitNextStepBar({
  workspace,
  data,
  encounter,
  onCall,
  onOpenTab,
  onCloseVisit,
}: {
  workspace: Workspace;
  data: State;
  encounter: Encounter;
  onCall?: () => void;
  onOpenTab: (tab: string) => void;
  onCloseVisit?: () => void;
}) {
  if (encounter.closed) return null;
  const work = visitWork(data, encounter);

  let label = "";
  let cta = "";
  let onClick: (() => void) | undefined;

  if (encounter.status === "WAITING" && onCall) {
    label = "Người bệnh đang chờ trong hàng đợi";
    cta = "Gọi số ngay";
    onClick = onCall;
  } else if (
    encounter.status === "NO_SHOW" &&
    (workspace === "doctor" || workspace === "admin") &&
    onCloseVisit
  ) {
    label = "Người bệnh không tới khám — hủy chỉ định chưa thu và đóng lượt";
    cta = "Xử lý đóng lượt";
    onClick = onCloseVisit;
  } else if (
    work.unpaid.length > 0 &&
    (workspace === "cashier" || workspace === "admin")
  ) {
    label = `Còn ${work.unpaid.length} dịch vụ chưa thanh toán`;
    cta = "Thu viện phí";
    onClick = () => onOpenTab("billing");
  } else if (
    work.pendingTests.length > 0 &&
    (workspace === "technician" || workspace === "admin")
  ) {
    label = `Còn ${work.pendingTests.length} chỉ định cận lâm sàng chờ thực hiện`;
    cta = "Xử lý cận lâm sàng";
    onClick = () => onOpenTab("orders");
  } else if (
    work.pendingDrugs.length > 0 &&
    (workspace === "pharmacist" || workspace === "admin")
  ) {
    label = `Còn ${work.pendingDrugs.length} đơn thuốc chờ cấp phát`;
    cta = "Mở đơn thuốc";
    onClick = () => onOpenTab("prescriptions");
  } else if (
    encounter.status === "ADMISSION_ORDERED" &&
    (workspace === "reception" || workspace === "admin")
  ) {
    label = "Bác sĩ đã chỉ định nhập viện — cần lập hồ sơ bệnh án";
    cta = "Lập bệnh án";
    onClick = () => onOpenTab("inpatient");
  } else if (
    encounter.status === "ADMISSION_READY" &&
    (workspace === "nurse" || workspace === "admin")
  ) {
    label = "Hồ sơ nhập viện đã sẵn sàng — cần tiếp nhận & xếp giường";
    cta = "Xếp giường";
    onClick = () => onOpenTab("inpatient");
  } else if (
    (workspace === "doctor" || workspace === "admin") &&
    !encounter.diagnosis
  ) {
    label = "Ghi nhận chẩn đoán, sinh hiệu và hướng xử trí";
    cta = "Ghi bệnh án";
    onClick = () => onOpenTab("exam");
  } else if (
    (workspace === "doctor" || workspace === "admin") &&
    work.unpaid.length === 0 &&
    work.pendingTests.length === 0 &&
    work.pendingDrugs.length === 0 &&
    encounter.depositBalance === 0 &&
    !encounter.cardHeld &&
    !["ADMISSION_ORDERED", "ADMISSION_READY"].includes(encounter.status) &&
    onCloseVisit
  ) {
    label = "Các dịch vụ và thủ tục đã hoàn tất — sẵn sàng kết thúc đợt";
    cta = "Kết thúc đợt";
    onClick = onCloseVisit;
  }

  if (!label || !onClick) return null;

  return (
    <div className="next-step-bar" role="region" aria-label="Bước tiếp theo">
      <div className="next-step-bar-copy">
        <span>Bước tiếp theo đề xuất</span>
        <strong>{label}</strong>
      </div>
      <Button type="primary" icon={<ArrowRightOutlined />} onClick={onClick}>
        {cta}
      </Button>
    </div>
  );
}
