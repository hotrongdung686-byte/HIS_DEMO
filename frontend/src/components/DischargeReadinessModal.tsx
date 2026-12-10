import { useEffect, useState } from "react";
import { Alert, App as AntApp, Button, Input, Modal, Space } from "antd";
import { api } from "../api";
import { money, type Encounter, type State } from "../types";

type CareTaskSummary = {
  id: number;
  encounterId: number;
  status: string;
};

export default function DischargeReadinessModal({
  encounter,
  data,
  tasks,
  onClose,
  onNavigateTab,
  onUpdated,
}: {
  encounter: Encounter | null;
  data: State;
  tasks: CareTaskSummary[];
  onClose: () => void;
  onNavigateTab: (tab: string) => void;
  onUpdated: () => Promise<void>;
}) {
  const { message } = AntApp.useApp();
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState("Hoàn thành điều trị");

  useEffect(() => {
    if (!encounter) return;
    setOutcome(
      encounter.disposition === "REFER"
        ? "Chuyển tuyến"
        : encounter.disposition === "NO_SHOW"
          ? "Người bệnh không tới"
          : "Hoàn thành điều trị",
    );
  }, [encounter]);

  if (!encounter) return null;

  const targetOrders = data.orders.filter((o) => o.encounterId === encounter.id);
  const unpaidOrders = targetOrders.filter(
    (o) => !o.receiptId && o.status !== "CANCELLED",
  );
  const incompletePaidOrders = targetOrders.filter(
    (o) => o.receiptId && !["COMPLETED", "CANCELLED"].includes(o.status),
  );
  const pendingDrugs = data.prescriptions.filter(
    (r) => r.encounterId === encounter.id && r.status === "PENDING",
  );
  const pendingRefunds = data.refunds.filter(
    (r) => r.encounterId === encounter.id && r.status === "PENDING",
  );
  const pendingCare = tasks.filter(
    (t) => t.encounterId === encounter.id && t.status !== "COMPLETED",
  );
  const admissionIncomplete = ["ADMISSION_ORDERED", "ADMISSION_READY"].includes(
    encounter.status,
  );

  const blockers = [
    unpaidOrders.length > 0 && {
      key: "unpaid",
      text: `Còn ${unpaidOrders.length} dịch vụ chưa thanh toán`,
      tab: "billing",
    },
    incompletePaidOrders.length > 0 && {
      key: "incomplete",
      text: `Còn ${incompletePaidOrders.length} dịch vụ đã thu chưa trả kết quả`,
      tab: "orders",
    },
    encounter.depositBalance > 0 && {
      key: "deposit",
      text: `Còn số dư tạm ứng ${money(encounter.depositBalance)} chưa hoàn/quyết toán`,
      tab: "billing",
    },
    pendingDrugs.length > 0 && {
      key: "drugs",
      text: `Còn ${pendingDrugs.length} đơn thuốc chưa cấp phát`,
      tab: "prescriptions",
    },
    pendingRefunds.length > 0 && {
      key: "refunds",
      text: `Còn ${pendingRefunds.length} yêu cầu hoàn tiền chờ duyệt`,
      tab: "billing",
    },
    encounter.cardHeld && {
      key: "card",
      text: "Chưa trả thẻ BHYT cho người bệnh",
      tab: "billing",
    },
    pendingCare.length > 0 && {
      key: "care",
      text: `Còn ${pendingCare.length} phiếu chăm sóc/hỗ trợ chưa hoàn tất`,
      tab: "inpatient",
    },
    admissionIncomplete && {
      key: "admit",
      text: "Đang có chỉ định nhập viện chưa nhận giường (cập nhật hướng xử trí nếu không nhập viện)",
      tab: "exam",
    },
  ].filter(Boolean) as { key: string; text: string; tab: string }[];

  const cancellableUnpaid = unpaidOrders.filter((o) => o.status === "ORDERED");

  return (
    <Modal
      open
      title="Kiểm tra & kết thúc đợt khám"
      onCancel={() => !saving && onClose()}
      footer={null}
      destroyOnHidden
    >
      <Space direction="vertical" style={{ width: "100%" }} size={12}>
        {blockers.length === 0 ? (
          <Alert
            type="success"
            showIcon
            message="Đủ điều kiện kết thúc đợt khám"
            description="Tất cả dịch vụ, tạm ứng, đơn thuốc, hoàn tiền, phiếu hỗ trợ và thẻ BHYT đã hoàn tất."
          />
        ) : (
          <Alert
            type="warning"
            showIcon
            message={`Còn ${blockers.length} điều kiện cần xử lý trước khi đóng`}
            description={
              <ul style={{ margin: "6px 0 0 16px", padding: 0 }}>
                {blockers.map((b) => (
                  <li key={b.key} style={{ marginBottom: 4 }}>
                    {b.text}{" "}
                    <Button
                      type="link"
                      size="small"
                      onClick={() => {
                        onClose();
                        onNavigateTab(b.tab);
                      }}
                    >
                      Mở mục
                    </Button>
                  </li>
                ))}
              </ul>
            }
          />
        )}
        {encounter.status === "NO_SHOW" && cancellableUnpaid.length > 0 && (
          <Button
            danger
            loading={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await api(`/encounters/${encounter.id}/cancel-unpaid`, "POST", {
                  reason: "Người bệnh không tới",
                });
                await onUpdated();
                message.success("Đã hủy các chỉ định chưa thu");
              } catch (err) {
                message.error((err as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            Hủy {cancellableUnpaid.length} chỉ định chưa thu (Vắng mặt)
          </Button>
        )}
        <div>
          <label htmlFor="close-outcome-input">
            Kết quả điều trị / hướng ra viện
          </label>
          <Input
            id="close-outcome-input"
            value={outcome}
            onChange={(ev) => setOutcome(ev.target.value)}
            maxLength={200}
          />
        </div>
        <Space style={{ justifyContent: "flex-end", width: "100%" }}>
          <Button onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button
            type="primary"
            loading={saving}
            disabled={blockers.length > 0 || !outcome.trim()}
            onClick={async () => {
              setSaving(true);
              try {
                await api(`/encounters/${encounter.id}/close`, "POST", {
                  outcome: outcome.trim(),
                });
                await onUpdated();
                onClose();
                message.success("Đã kết thúc đợt khám");
              } catch (err) {
                message.error((err as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            Xác nhận kết thúc
          </Button>
        </Space>
      </Space>
    </Modal>
  );
}
