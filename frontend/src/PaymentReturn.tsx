import { Button, Result, Typography } from "antd";
export default function PaymentReturn() {
  const params = new URLSearchParams(location.search),
    raw = params.get("vnp_TxnRef") || params.get("orderId") || "";
  const reference = /^HIS[a-f0-9]{32}$/.test(raw) ? raw : "";
  return (
    <main className="payment-return">
      <div>
        <Result
          status="info"
          title="Bạn đã quay lại HIS One"
          subTitle="Kết quả thanh toán đang được đối chiếu tại quầy. Trang này không xác nhận đã thu tiền."
          extra={
            <Button type="primary" href="/cashier">
              Về quầy thu ngân
            </Button>
          }
        />
        {reference && (
          <Typography.Paragraph copyable={{ text: reference }}>
            Mã giao dịch: {reference}
          </Typography.Paragraph>
        )}
        <p>
          Bạn có thể đóng tab này và trở lại màn hình thu ngân đang mở để kiểm
          tra kết quả từ cổng thanh toán.
        </p>
      </div>
    </main>
  );
}
