import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  App,
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  QRCode,
  Radio,
  Row,
  Space,
  Tag,
} from "antd";
import {
  BankOutlined,
  CheckCircleOutlined,
  ExportOutlined,
  ReloadOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { api } from "./api";
import { bill, labels, money, type Encounter, type Order } from "./types";

type OnlinePayment = {
  id: string;
  encounterId: number;
  provider: string;
  status: string;
  amount: number;
  paymentUrl?: string;
  message: string;
  receiptId?: number;
  providerTransactionId?: string;
  createdAt: string;
  expiresAt: string;
};
const stateLabel: Record<string, string> = {
  CREATING: "Đang tạo giao dịch",
  PENDING: "Chờ xác minh",
  SUCCEEDED: "Đã thanh toán",
  FAILED: "Không thành công",
  REVIEW: "Cần đối soát",
};
const waiting = (p: OnlinePayment) =>
  ["CREATING", "PENDING", "REVIEW"].includes(p.status);
function paymentLink(p: OnlinePayment) {
  try {
    const url = new URL(p.paymentUrl || "");
    return url.protocol === "https:" &&
      url.hostname ===
        (p.provider === "MOMO"
          ? "test-payment.momo.vn"
          : "sandbox.vnpayment.vn")
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
export type PaymentSummary = { encounterId: number; due: number; net: number };
export default function PaymentPanel({
  encounter,
  orders,
  disabled,
  onPay,
  onUpdated,
  onSummaryChange,
  onBusyChange,
}: {
  encounter: Encounter;
  orders: Order[];
  disabled: boolean;
  onPay: (values: Record<string, unknown>) => Promise<void>;
  onUpdated: () => Promise<void>;
  onSummaryChange?: (summary: PaymentSummary) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [form] = Form.useForm(),
    values = Form.useWatch([], form) || {};
  const { message, modal } = App.useApp();
  const [busy, setBusy] = useState(false),
    [checking, setChecking] = useState<string | null>(null),
    [cashReceived, setCashReceived] = useState<number | null>(null);
  const requestKey = useRef(crypto.randomUUID());
  const queryClient = useQueryClient();
  const autoChecking = useRef(false);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    onBusyChange?.(busy || checking !== null);
  }, [busy, checking, onBusyChange]);
  useEffect(() => {
    if (!busy && !checking) {
      setElapsed(0);
      return;
    }
    const timer = setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => clearInterval(timer);
  }, [busy, checking]);
  const config = useQuery({
    queryKey: ["payment-config"],
    queryFn: () =>
      api<{ sandbox: boolean; vnpay: boolean; momo: boolean }>(
        "/payments/config",
      ),
  });
  const history = useQuery({
    queryKey: ["online-payments", encounter.id],
    queryFn: () =>
      api<OnlinePayment[]>(`/encounters/${encounter.id}/online-payments`),
    refetchInterval: (q) => (q.state.data?.some(waiting) ? 5000 : false),
  });
  const entries = history.data || [],
    active = entries.find(waiting);
  useEffect(() => {
    if (!active || !["PENDING", "CREATING"].includes(active.status)) return;
    const id = active.id;
    const reconcile = async () => {
      if (document.hidden || autoChecking.current) return;
      autoChecking.current = true;
      try {
        const result = await api<OnlinePayment>(
          `/payments/${id}/refresh`,
          "POST",
          {},
        );
        queryClient.setQueryData<OnlinePayment[]>(
          ["online-payments", encounter.id],
          (old) => (old || []).map((p) => (p.id === id ? result : p)),
        );
      } catch {
        /* A manual check surfaces errors; keep the last verified status during automatic checks. */
      } finally {
        autoChecking.current = false;
      }
    };
    const timer = setInterval(() => void reconcile(), 20000);
    if (Date.now() - new Date(active.createdAt).getTime() > 15000)
      void reconcile();
    return () => clearInterval(timer);
  }, [active?.id, active?.status, encounter.id, queryClient]);
  const q = bill(
      orders,
      values.discountPercent || 0,
      values.sponsor || 0,
      values.otherSupport || 0,
    ),
    due = Math.max(0, q.net - encounter.depositBalance);
  useEffect(() => {
    onSummaryChange?.({ encounterId: encounter.id, due, net: q.net });
  }, [encounter.id, due, q.net, onSummaryChange]);
  const online = values.method && values.method !== "CASH",
    method = values.method || "CASH";
  const onlineAllowed = due >= 10000 && due <= 50000000;
  const lastReceipt = useRef<number>();
  const lastFailure = useRef<string>();
  useEffect(() => {
    const failed = entries.find((p) => p.status === "FAILED");
    if (failed && failed.id !== lastFailure.current) {
      lastFailure.current = failed.id;
      requestKey.current = crypto.randomUUID();
    }
    const latest = entries.find((p) => p.status === "SUCCEEDED" && p.receiptId);
    if (latest?.receiptId && latest.receiptId !== lastReceipt.current) {
      lastReceipt.current = latest.receiptId;
      requestKey.current = crypto.randomUUID();
      void onUpdated();
    }
  }, [history.data]);
  async function verify(p: OnlinePayment) {
    setChecking(p.id);
    try {
      const result = await api<OnlinePayment>(
        `/payments/${p.id}/refresh`,
        "POST",
        {},
      );
      await history.refetch();
      await onUpdated();
      if (result.status === "SUCCEEDED") message.success(result.message);
      else message.info(result.message);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setChecking(null);
    }
  }
  async function submit(v: Record<string, unknown>) {
    setBusy(true);
    try {
      if (v.method === "CASH") {
        await onPay(v);
        form.resetFields();
        setCashReceived(null);
        message.success(
          orders.some((order) => order.kind === "LAB")
            ? `Đợt #${encounter.id} đã quyết toán xét nghiệm. Mời người bệnh đến khu lấy mẫu.`
            : "Đã lập phiếu thu tiền mặt",
        );
      } else {
        const result = await api<OnlinePayment>(
          `/encounters/${encounter.id}/online-payments`,
          "POST",
          {
            provider: v.method,
            discountPercent: v.discountPercent || 0,
            sponsor: v.sponsor || 0,
            otherSupport: v.otherSupport || 0,
            source: v.source || "",
            requestKey: requestKey.current,
          },
        );
        await history.refetch();
        if (result.status === "FAILED") {
          requestKey.current = crypto.randomUUID();
          message.error(result.message);
        } else message.info(result.message);
      }
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="payment-workspace">
      <div className="payment-section-heading">
        <h3>Thanh toán viện phí</h3>
        <Tag color="blue">Môi trường thử nghiệm</Tag>
      </div>
      {(busy || checking) && (
        <Alert
          className="section"
          type="info"
          showIcon
          message={
            checking
              ? `Đang hỏi cổng thanh toán · ${elapsed}s`
              : `Đang xử lý yêu cầu · ${elapsed}s`
          }
          description={
            elapsed >= 8
              ? "Cổng đang phản hồi chậm. Màn hình sẽ kết thúc chờ và báo trạng thái; bạn không cần bấm thanh toán lần nữa."
              : "Giữ màn hình mở để nhận kết quả."
          }
        />
      )}
      {config.isError || history.isError ? (
        <Alert
          type="error"
          showIcon
          message="Chưa tải được trạng thái thanh toán"
          action={
            <Button
              onClick={() => {
                void config.refetch();
                void history.refetch();
              }}
            >
              Thử lại
            </Button>
          }
        />
      ) : null}
      {active && (
        <Card
          className="online-payment-active"
          title={
            <Space>
              <Tag color={active.provider === "MOMO" ? "magenta" : "blue"}>
                {active.provider}
              </Tag>
              <b>{money(active.amount)}</b>
            </Space>
          }
        >
          <Alert
            showIcon
            type={active.status === "REVIEW" ? "error" : "info"}
            message={stateLabel[active.status]}
            description={active.message}
          />
          <div className="payment-reference">
            Mã giao dịch <code>{active.id}</code>
          </div>
          {paymentLink(active) && active.status === "PENDING" && (
            <div className="payment-qr-area">
              <QRCode value={paymentLink(active)!} size={176} />
              <div>
                <h4>
                  Tiếp tục trên {active.provider === "MOMO" ? "MoMo" : "VNPay"}
                </h4>
                <p>
                  Mở trang thanh toán hoặc quét mã dẫn tới trang thanh toán thử
                  nghiệm.
                </p>
                <Button
                  icon={<ExportOutlined />}
                  href={paymentLink(active)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Mở trang thanh toán
                </Button>
                <small>
                  Hạn mở thanh toán:{" "}
                  {new Date(active.expiresAt).toLocaleString("vi-VN")}
                </small>
              </div>
            </div>
          )}
          {active.status !== "REVIEW" && (
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              loading={checking === active.id}
              onClick={() => verify(active)}
            >
              Kiểm tra kết quả thanh toán
            </Button>
          )}
          <p className="payment-hint">
            HIS tự hỏi lại cổng mỗi 20 giây khi màn hình này đang mở. Trạng thái
            “Chờ xác minh” không phải đang tải; bạn vẫn có thể trở về danh sách.
            Chỉ lập phiếu thu sau xác minh, không thu lại tiền mặt khi giao dịch
            còn chờ.
          </p>
        </Card>
      )}
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          discountPercent: 0,
          sponsor: 0,
          otherSupport: 0,
          source: "",
          method: "CASH",
        }}
        disabled={disabled || busy || !!active}
        onFinish={(v) => {
          if (v.method === "CASH") {
            if ((cashReceived ?? due) < due) {
              message.error("Tiền khách đưa chưa đủ số tiền cần thu");
              return;
            }
            modal.confirm({
              title:
                due > 0 ? "Xác nhận đã nhận tiền mặt" : "Xác nhận quyết toán",
              content: (
                <>
                  <div>
                    <strong>
                      {encounter.patientName} · Đợt #{encounter.id}
                    </strong>
                  </div>
                  <div>{orders.map((order) => order.name).join(", ")}</div>
                  <div>
                    {due > 0
                      ? `Thu ${money(due)}. Tiền trả lại ${money((cashReceived ?? due) - due)}.`
                      : `Đối trừ tạm ứng. Hoàn dư ${money(Math.max(0, encounter.depositBalance - q.net))}.`}
                  </div>
                </>
              ),
              okText: "Đã đối chiếu · Lập phiếu",
              cancelText: "Kiểm tra lại",
              onOk: () => submit(v),
            });
          } else void submit(v);
        }}
      >
        {orders.length > 0 ? (
          <>
            <Row gutter={12}>
              <Col xs={24} sm={8}>
                <Form.Item name="discountPercent" label="Miễn giảm (%)">
                  <InputNumber min={0} max={100} precision={0} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item name="sponsor" label="Tài trợ (đ)">
                  <InputNumber min={0} max={1000000000} precision={0} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item name="otherSupport" label="Nguồn khác (đ)">
                  <InputNumber min={0} max={1000000000} precision={0} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item
              name="source"
              label="Tên nguồn tài trợ"
              rules={
                values.sponsor > 0
                  ? [
                      {
                        required: true,
                        whitespace: true,
                        message: "Nhập nguồn tài trợ",
                      },
                    ]
                  : []
              }
            >
              <Input maxLength={500} placeholder="Nhập khi có tài trợ" />
            </Form.Item>
            <Form.Item name="method" label="Chọn phương thức thanh toán">
              <Radio.Group className="payment-methods">
                <Radio.Button value="CASH">
                  <WalletOutlined />
                  <strong>Tiền mặt</strong>
                  <small>Thu tại quầy</small>
                </Radio.Button>
                <Radio.Button value="MOMO" disabled={!config.data?.momo}>
                  <span className="payment-momo">m</span>
                  <strong>MoMo</strong>
                  <small>Ví điện tử</small>
                </Radio.Button>
                <Radio.Button value="VNPAY" disabled={!config.data?.vnpay}>
                  <BankOutlined />
                  <strong>VNPay</strong>
                  <small>QR / ngân hàng</small>
                </Radio.Button>
              </Radio.Group>
            </Form.Item>
            <div className="bill-summary">
              <p>
                Chi phí dịch vụ <b>{money(q.gross)}</b>
              </p>
              <p>
                BHYT mô phỏng <b>− {money(q.insurance)}</b>
              </p>
              <p>
                Miễn giảm & hỗ trợ{" "}
                <b>
                  −{" "}
                  {money(
                    q.reduction +
                      (values.sponsor || 0) +
                      (values.otherSupport || 0),
                  )}
                </b>
              </p>
              <p>
                Đối trừ tạm ứng{" "}
                <b>
                  −{" "}
                  {money(
                    Math.min(Math.max(0, q.net), encounter.depositBalance),
                  )}
                </b>
              </p>
              <p className="total">
                <span>
                  {q.net >= encounter.depositBalance
                    ? "Còn phải thu"
                    : "Hoàn dư tạm ứng"}
                </span>
                <b>{money(Math.abs(q.net - encounter.depositBalance))}</b>
              </p>
            </div>
            {!online && due > 0 && (
              <div className="cash-tender">
                <label htmlFor="cash-received">Tiền khách đưa (đ)</label>
                <InputNumber
                  id="cash-received"
                  min={0}
                  max={1000000000}
                  precision={0}
                  value={cashReceived ?? due}
                  onChange={(v) => setCashReceived(v)}
                  formatter={(v) =>
                    String(v ?? "").replace(/\B(?=(\d{3})+(?!\d))/g, " ")
                  }
                />
                <span>
                  Trả lại{" "}
                  <b>{money(Math.max(0, (cashReceived ?? due) - due))}</b>
                </span>
              </div>
            )}
            {online && (
              <Alert
                type={onlineAllowed ? "info" : "warning"}
                showIcon
                message={
                  onlineAllowed
                    ? `Tạo giao dịch thử nghiệm ${method === "MOMO" ? "MoMo" : "VNPay"}`
                    : "Số tiền nằm ngoài phạm vi thanh toán trực tuyến"
                }
                description={
                  onlineAllowed
                    ? "Người bệnh hoàn tất tại cổng thanh toán. HIS sẽ xác minh kết quả trước khi lập phiếu thu."
                    : "Hỗ trợ 10.000đ–50.000.000đ sau đối trừ tạm ứng. Chọn tiền mặt để quyết toán số tiền còn lại hoặc hoàn dư."
                }
              />
            )}
            <Button
              block
              type="primary"
              htmlType="submit"
              loading={busy}
              icon={online ? <ExportOutlined /> : <CheckCircleOutlined />}
              className="payment-submit"
              disabled={
                disabled ||
                !!active ||
                history.isPending ||
                history.isError ||
                q.net < 0 ||
                (online && !onlineAllowed)
              }
            >
              {online
                ? `Tạo thanh toán ${method === "MOMO" ? "MoMo" : "VNPay"}`
                : "Xác nhận thanh toán tiền mặt"}
            </Button>
          </>
        ) : (
          !active && (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Không có dịch vụ chờ thu"
            />
          )
        )}
      </Form>
      {!!entries.length && (
        <section className="payment-history">
          <h4>Giao dịch trực tuyến của đợt khám</h4>
          {entries.map((p) => (
            <div key={p.id}>
              <div>
                <strong>
                  {labels[p.provider] || p.provider} · {money(p.amount)}
                </strong>
                <small>
                  {new Date(p.createdAt).toLocaleString("vi-VN")} · {p.id}
                </small>
                <span>{p.message}</span>
                {p.receiptId && <b>Phiếu thu #{p.receiptId}</b>}
              </div>
              <Tag
                color={
                  p.status === "SUCCEEDED"
                    ? "green"
                    : p.status === "FAILED"
                      ? "red"
                      : "gold"
                }
              >
                {stateLabel[p.status] || p.status}
              </Tag>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
