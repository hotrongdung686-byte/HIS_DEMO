import { Alert, App, Button, Descriptions, Modal, Space, Steps } from "antd";
import { CopyOutlined, ExportOutlined } from "@ant-design/icons";

export const insuranceLookupUrl =
  "https://baohiemxahoi.gov.vn/tracuu/pages/tra-cuu-thoi-han-su-dung-thebhyt.aspx";

export default function InsuranceLookup({
  open,
  onClose,
  card,
  name,
  birth,
}: {
  open: boolean;
  onClose: () => void;
  card: string;
  name: string;
  birth: string;
}) {
  const { message } = App.useApp();
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      message.success("Đã sao chép");
    } catch {
      message.info(
        "Không thể sao chép tự động. Bạn có thể chọn và sao chép thông tin bên dưới.",
      );
    }
  }
  return (
    <Modal
      title="Tra cứu BHYT trên cổng BHXH"
      open={open}
      onCancel={onClose}
      width={640}
      footer={<Button onClick={onClose}>Đóng tra cứu</Button>}
    >
      <Alert
        type="warning"
        showIcon
        message="Chưa xác minh với BHXH"
        description="HIS chưa được cấp tài khoản kết nối. Thông tin và thời hạn tự nhập không phải kết quả xác minh thẻ."
      />
      <Descriptions
        column={1}
        bordered
        size="small"
        className="section"
        items={[
          {
            key: "card",
            label: "Mã thẻ / mã số BHXH",
            children: (
              <Space>
                {card}
                <Button
                  type="text"
                  size="small"
                  aria-label="Sao chép mã thẻ"
                  icon={<CopyOutlined />}
                  onClick={() => copy(card)}
                />
              </Space>
            ),
          },
          {
            key: "name",
            label: "Họ và tên",
            children: (
              <Space>
                {name}
                <Button
                  type="text"
                  size="small"
                  aria-label="Sao chép họ tên"
                  icon={<CopyOutlined />}
                  onClick={() => copy(name)}
                />
              </Space>
            ),
          },
          { key: "birth", label: "Ngày / năm sinh", children: birth },
        ]}
      />
      <Steps
        direction="vertical"
        size="small"
        current={0}
        items={[
          {
            title: "Mở trang tra cứu chính thức",
            description: "Trang BHXH được mở ở tab mới.",
          },
          {
            title: "Nhập thông tin và xác thực trên cổng",
            description:
              "Bạn tự thực hiện mã xác thực hoặc đăng nhập nếu được yêu cầu.",
          },
          {
            title: "Đối chiếu kết quả với hồ sơ",
            description:
              "Kết quả tại cổng không tự đồng bộ về HIS. Trạng thái ở đây vẫn là chưa xác minh.",
          },
        ]}
      />
      <Button
        type="primary"
        icon={<ExportOutlined />}
        href={insuranceLookupUrl}
        target="_blank"
        rel="noopener noreferrer"
        block
        className="section"
      >
        Mở tra cứu chính thức của BHXH
      </Button>
      <p className="muted">
        Nếu trang tra cứu đang gián đoạn, truy cập{" "}
        <a
          href="https://baohiemxahoi.gov.vn"
          target="_blank"
          rel="noopener noreferrer"
        >
          Cổng thông tin BHXH Việt Nam
        </a>{" "}
        và chọn mục Tra cứu trực tuyến. HIS không gửi thông tin người bệnh qua
        đường dẫn này.
      </p>
    </Modal>
  );
}
