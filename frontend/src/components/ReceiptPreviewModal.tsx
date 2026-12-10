import { Alert, App as AntApp, Button, Descriptions, Modal, Space } from "antd";
import { pdf } from "../api";
import { labels, money, type Receipt } from "../types";

export default function ReceiptPreviewModal({
  receipt,
  patientName,
  canExportPdf,
  onClose,
}: {
  receipt: Receipt | null;
  patientName: string;
  canExportPdf: boolean;
  onClose: () => void;
}) {
  const { message } = AntApp.useApp();

  return (
    <Modal
      open={!!receipt}
      title={"Chứng từ mô phỏng #" + receipt?.id}
      footer={
        <Space>
          <Button onClick={onClose}>Đóng</Button>
          <Button
            type="primary"
            disabled={!canExportPdf}
            onClick={() =>
              receipt && pdf(receipt.id).catch((e) => message.error(e.message))
            }
          >
            Tải PDF
          </Button>
        </Space>
      }
      onCancel={onClose}
    >
      {receipt && (
        <>
          <Alert
            type="info"
            message="Chứng từ demo, không có giá trị hóa đơn điện tử."
          />
          <Descriptions
            column={1}
            className="section"
            bordered
            size="small"
            items={[
              { key: "p", label: "NB", children: patientName },
              { key: "t", label: "Loại", children: labels[receipt.type] },
              { key: "g", label: "Tổng gốc", children: money(receipt.gross) },
              {
                key: "i",
                label: "BHYT mô phỏng",
                children: money(receipt.insurance),
              },
              {
                key: "d",
                label: "Miễn giảm",
                children: money(receipt.discount),
              },
              {
                key: "s",
                label: "Tài trợ / khác",
                children: money(receipt.sponsor + receipt.otherSupport),
              },
              {
                key: "a",
                label: "Đối trừ tạm ứng",
                children: money(receipt.depositUsed),
              },
              {
                key: "r",
                label: "Hoàn dư tạm ứng",
                children: money(receipt.depositRefund),
              },
              {
                key: "m",
                label: "Thu / chi thực tế",
                children: <b>{money(receipt.amount)}</b>,
              },
            ]}
          />
        </>
      )}
    </Modal>
  );
}
