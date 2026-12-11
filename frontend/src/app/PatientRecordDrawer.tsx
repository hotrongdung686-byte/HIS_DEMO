import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Row,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ApartmentOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import PatientContext from "../PatientContext";
import VisitNextStepBar from "../components/VisitNextStepBar";
import VisitProgress from "../VisitProgress";
import QuickExam from "../QuickExam";
import QuickOrder from "../QuickOrder";
import PaymentPanel from "../PaymentPanel";
import { api, clinicalPdf } from "../api";
import { beds, labels, money, pharmacyCatalog } from "../types";
import type { Encounter, Order, Receipt, State } from "../types";
import type { Workspace } from "../workspaces";
import { options, rooms, tag } from "./types";
import type { Field } from "./types";

const { Title } = Typography;

export default function PatientRecordDrawer({
  workspace,
  encounter: e,
  data: d,
  orders,
  pending,
  active,
  tab,
  setTab,
  examDirty,
  examSaving,
  setExamDirty,
  setExamSaving,
  orderColumns,
  can,
  act,
  command,
  refresh,
  closeRecord,
  setCloseTarget,
  setReceipt,
}: {
  workspace: Workspace;
  encounter: Encounter | undefined;
  data: State;
  orders: Order[];
  pending: Order[];
  active: Encounter[];
  tab: string;
  setTab: (tab: string) => void;
  examDirty: boolean;
  examSaving: boolean;
  setExamDirty: (v: boolean) => void;
  setExamSaving: (v: boolean) => void;
  orderColumns: ColumnsType<Order>;
  can: (...roles: string[]) => boolean;
  act: (path: string, body?: unknown, method?: string) => Promise<boolean>;
  command: (title: string, path: string, fields?: Field[]) => void;
  refresh: () => Promise<void>;
  closeRecord: () => void;
  setCloseTarget: (e: Encounter | null) => void;
  setReceipt: (r: Receipt | null) => void;
}) {
  const { message } = AntApp.useApp();
  const reason: Field = { name: "reason", label: "Lý do", required: true };
  const action = (label: string, fn: () => void, disabled = false) => (
    <Button size="small" disabled={disabled} onClick={fn}>
      {label}
    </Button>
  );

  return (
    <Drawer
      className="patient-record"
      open={!!e}
      title="Hồ sơ đợt khám"
      width="min(1240px, 100vw)"
      zIndex={950}
      onClose={closeRecord}
      extra={
        <Button disabled={examSaving} onClick={closeRecord}>
          Trở về danh sách
        </Button>
      }
      destroyOnHidden
    >
      {e && (
        <>
          <PatientContext
            encounter={e}
            patient={d.patients.find((p) => p.id === e.patientId)}
            status={
              <>
                {tag(e.status)}
                {tag(e.payer)}
                {e.cardHeld && <Tag color="orange">Đang giữ thẻ BHYT</Tag>}
              </>
            }
          />
          <VisitNextStepBar
            workspace={workspace}
            data={d}
            encounter={e}
            onCall={
              can("DOCTOR", "NURSE", "RECEPTION") && e.status === "WAITING"
                ? () => void act("/encounters/" + e.id + "/call")
                : undefined
            }
            onOpenTab={setTab}
            onCloseVisit={
              can("DOCTOR") && !examDirty && !examSaving
                ? () => setCloseTarget(e)
                : undefined
            }
          />
          <VisitProgress
            data={d}
            encounter={e}
            onOpen={setTab}
            tabs={
              workspace === "admin"
                ? ["exam", "orders", "billing", "prescriptions"]
                : workspace === "doctor"
                  ? ["exam", "orders", "prescriptions"]
                  : workspace === "cashier"
                    ? ["billing", "orders"]
                    : workspace === "pharmacist"
                      ? ["prescriptions"]
                      : ["orders"]
            }
          />
          <Tabs
            activeKey={tab}
            onChange={setTab}
            items={[
              {
                key: "exam",
                label: (
                  <Space size={6}>
                    <MedicineBoxOutlined />
                    <span>Bệnh án & xử trí</span>
                  </Space>
                ),
                children: (
                  <>
                    {can("DOCTOR") && !e.closed ? (
                      <QuickExam
                        key={e.id}
                        encounter={e}
                        pendingTests={
                          orders.filter(
                            (o) =>
                              o.kind !== "EXAM" &&
                              !["COMPLETED", "CANCELLED"].includes(o.status),
                          ).length
                        }
                        onSaved={refresh}
                        onDirty={setExamDirty}
                        onBusy={setExamSaving}
                        onOrders={() => setTab("orders")}
                      />
                    ) : (
                      <Descriptions
                        bordered
                        size="small"
                        column={{ xs: 1, sm: 2 }}
                        items={[
                          {
                            key: "d",
                            label: "Chẩn đoán",
                            children: e.diagnosis || "Chưa ghi nhận",
                          },
                          {
                            key: "v",
                            label: "Sinh hiệu",
                            children: e.vitals || "—",
                          },
                          {
                            key: "n",
                            label: "Nội dung khám",
                            children: e.clinicalNote || "—",
                          },
                          {
                            key: "f",
                            label: "Hẹn khám",
                            children: e.followup || "—",
                          },
                          {
                            key: "dis",
                            label: "Hướng xử trí",
                            children: labels[e.disposition] || "—",
                          },
                        ]}
                      />
                    )}
                    <Space className="section" wrap>
                      <Button
                        disabled={!can("DOCTOR", "NURSE", "RECEPTION")}
                        onClick={() =>
                          clinicalPdf("encounters", e.id).catch((err) =>
                            message.error(err.message),
                          )
                        }
                      >
                        Phiếu khám PDF
                      </Button>

                      <Button
                        disabled={
                          !can("DOCTOR") ||
                          e.closed ||
                          examDirty ||
                          examSaving
                        }
                        title={
                          examDirty
                            ? "Lưu bệnh án đang nhập trước khi chuyển bước"
                            : undefined
                        }
                        onClick={() =>
                          command(
                            "Chuyển phòng khám",
                            "/encounters/" + e.id + "/room",
                            [
                              {
                                name: "room",
                                label: "Phòng nhận",
                                type: "select",
                                options: options(rooms),
                                required: true,
                              },
                            ],
                          )
                        }
                      >
                        Chuyển phòng
                      </Button>
                      <Button
                        disabled={
                          !can("DOCTOR") ||
                          e.closed ||
                          examDirty ||
                          examSaving
                        }
                        title={
                          examDirty
                            ? "Lưu bệnh án đang nhập trước khi chuyển bước"
                            : undefined
                        }
                        onClick={() => setCloseTarget(e)}
                      >
                        Kết thúc đợt / ra viện
                      </Button>
                    </Space>
                  </>
                ),
              },
              {
                key: "orders",
                label: (
                  <Space size={6}>
                    <ExperimentOutlined />
                    <span>Dịch vụ & kết quả</span>
                  </Space>
                ),
                children: (
                  <>
                    {can("DOCTOR") && !e.closed && (
                      <QuickOrder
                        key={e.id}
                        encounterId={e.id}
                        orders={orders}
                        onSaved={refresh}
                      />
                    )}
                    <Table
                      rowKey="id"
                      scroll={{ x: "max-content" }}
                      dataSource={orders}
                      columns={orderColumns}
                      pagination={false}
                      className="section"
                    />
                  </>
                ),
              },
              {
                key: "billing",
                label: (
                  <Space size={6}>
                    <WalletOutlined />
                    <span>Viện phí / BHYT</span>
                  </Space>
                ),
                children: (
                  <>
                    <Alert
                      type="warning"
                      showIcon
                      message="BHYT mô phỏng: phần hỗ trợ theo giá danh mục demo và tỷ lệ đã chọn khi tiếp nhận. Chưa phải quyết toán BHYT chính thức."
                    />
                    <Row gutter={20} className="section">
                      <Col xs={24} md={14}>
                        <Title level={5}>Dịch vụ chưa thanh toán</Title>
                        <Table
                          rowKey="id"
                          dataSource={pending}
                          pagination={false}
                          columns={orderColumns.slice(0, 3)}
                        />
                        <PaymentPanel
                          key={e.id}
                          encounter={e}
                          orders={pending}
                          disabled={!can("CASHIER") || e.closed}
                          onUpdated={refresh}
                          onPay={async (v) => {
                            await api(
                              "/encounters/" + e.id + "/payments",
                              "POST",
                              v,
                            );
                            await refresh();
                          }}
                        />
                      </Col>
                      <Col xs={24} md={10}>
                        <Card title="Tạm ứng" size="small">
                          <Statistic value={e.depositBalance} suffix="₫" />
                          <Space wrap>
                            <Button
                              disabled={!can("CASHIER") || e.closed}
                              onClick={() =>
                                command(
                                  "Thu tạm ứng",
                                  "/encounters/" + e.id + "/deposits",
                                  [
                                    {
                                      name: "amount",
                                      label: "Số tiền",
                                      type: "number",
                                      min: 1,
                                      max: 1000000000,
                                      required: true,
                                    },
                                    {
                                      name: "method",
                                      label: "Phương thức",
                                      type: "select",
                                      options: options(["CASH", "BANK"]),
                                      initial: "CASH",
                                      required: true,
                                    },
                                  ],
                                )
                              }
                            >
                              Thu tạm ứng
                            </Button>
                            <Button
                              disabled={
                                !can("CASHIER") ||
                                !e.depositBalance ||
                                e.closed
                              }
                              onClick={() =>
                                command(
                                  "Hoàn số dư tạm ứng",
                                  "/encounters/" + e.id + "/deposit-refund",
                                  [reason],
                                )
                              }
                            >
                              Hoàn tạm ứng
                            </Button>
                            <Button
                              disabled={
                                !can("CASHIER", "RECEPTION") ||
                                !e.cardHeld ||
                                e.closed
                              }
                              onClick={() =>
                                act("/encounters/" + e.id + "/card-return")
                              }
                            >
                              Trả thẻ BHYT
                            </Button>
                          </Space>
                        </Card>
                        <Title level={5} className="section">
                          Chứng từ đợt khám
                        </Title>
                        {d.receipts
                          .filter((r) => r.encounterId === e.id)
                          .map((r) => (
                            <Card
                              key={r.id}
                              size="small"
                              className="receipt-row"
                            >
                              <Space>
                                <b>#{r.id}</b>
                                {labels[r.type]}
                                <Tag>{labels[r.method] || r.method}</Tag>
                                <b>{money(r.amount)}</b>
                                {action("Xem", () => setReceipt(r))}
                              </Space>
                            </Card>
                          ))}
                      </Col>
                    </Row>
                  </>
                ),
              },
              {
                key: "prescriptions",
                label: (
                  <Space size={6}>
                    <DatabaseOutlined />
                    <span>Đơn thuốc & vật tư</span>
                  </Space>
                ),
                children: (
                  <>
                    <Alert
                      type="warning"
                      showIcon
                      message="Danh mục thuốc & vật tư y tế phục vụ thực hành đồ án; chưa tính viện phí và không thay thế đơn điều trị thật."
                    />
                    <Button
                      className="section"
                      type="primary"
                      icon={<PlusOutlined />}
                      disabled={!can("DOCTOR") || e.closed}
                      onClick={() =>
                        command(
                          "Kê đơn thuốc / vật tư y tế",
                          "/encounters/" + e.id + "/prescriptions",
                          [
                            {
                              name: "drugCode",
                              label: "Thuốc / Vật tư y tế",
                              type: "select",
                              required: true,
                              initial: "PARA-500",
                              options: pharmacyCatalog.map((item) => ({
                                value: item.code,
                                label: `[${labels[item.category]}] ${item.name} (${item.unit})`,
                              })),
                            },
                            {
                              name: "quantity",
                              label: "Số lượng",
                              type: "number",
                              min: 1,
                              max: 1000,
                              initial: 10,
                              required: true,
                            },
                            {
                              name: "instruction",
                              label: "Hướng dẫn sử dụng / ghi chú",
                              required: true,
                              initial: "Sáng 1, tối 1 sau ăn (mô phỏng)",
                            },
                          ],
                        )
                      }
                    >
                      Kê đơn thuốc / vật tư
                    </Button>
                    <Table
                      rowKey="id"
                      scroll={{ x: "max-content" }}
                      dataSource={d.prescriptions.filter(
                        (r) => r.encounterId === e.id,
                      )}
                      columns={[
                        { title: "Thuốc", dataIndex: "name" },
                        { title: "SL", dataIndex: "quantity" },
                        { title: "Ghi chú", dataIndex: "instruction" },
                        {
                          title: "Trạng thái",
                          render: (_, r) => tag(r.status),
                        },
                        {
                          title: "",
                          render: (_, r) =>
                            action(
                              "PDF",
                              () =>
                                clinicalPdf("prescriptions", r.id).catch(
                                  (err) => message.error(err.message),
                                ),
                              !can("DOCTOR", "PHARMACIST", "RECEPTION"),
                            ),
                        },
                      ]}
                    />
                  </>
                ),
              },
              {
                key: "inpatient",
                label: (
                  <Space size={6}>
                    <ApartmentOutlined />
                    <span>Nội trú / Tiếp đón / hồ sơ</span>
                  </Space>
                ),
                children: (
                  <>
                    <Descriptions
                      bordered
                      size="small"
                      items={[
                        {
                          key: "file",
                          label: "Bệnh án",
                          children: e.admissionFile ? "Đã lập" : "Chưa lập",
                        },
                        {
                          key: "bed",
                          label: "Giường / khoa",
                          children:
                            (e.bed || "Chưa nhận bệnh") +
                            " / " +
                            (e.department || "—"),
                        },
                        {
                          key: "archive",
                          label: "Lưu trữ",
                          children: e.archived ? "Đã lưu trữ" : "Chưa lưu trữ",
                        },
                      ]}
                    />
                    <Space wrap className="section">
                      <Button
                        disabled={
                          !can("RECEPTION") || e.closed || e.admissionFile
                        }
                        onClick={() =>
                          act("/encounters/" + e.id + "/admission-file")
                        }
                      >
                        Tiếp đón / hồ sơ lập bệnh án
                      </Button>
                      <Button
                        disabled={!can("NURSE") || e.closed || !!e.bed}
                        onClick={() =>
                          command(
                            "Nhận bệnh & xếp giường",
                            "/encounters/" + e.id + "/admit",
                            [
                              {
                                name: "bed",
                                label: "Giường trống",
                                type: "select",
                                required: true,
                                options: options(
                                  beds.filter(
                                    (b) => !active.some((v) => v.bed === b),
                                  ),
                                ),
                              },
                              {
                                name: "department",
                                label: "Khoa",
                                type: "select",
                                options: options(["Nội", "Ngoại", "Nhi"]),
                                required: true,
                              },
                            ],
                          )
                        }
                      >
                        Nhận bệnh / xếp giường
                      </Button>
                      <Button
                        disabled={
                          !can("DOCTOR", "NURSE") || e.closed || !e.bed
                        }
                        onClick={() =>
                          command(
                            "Chuyển khoa / giường",
                            "/encounters/" + e.id + "/ward-transfer",
                            [
                              {
                                name: "bed",
                                label: "Giường nhận",
                                type: "select",
                                required: true,
                                options: options(
                                  beds.filter(
                                    (b) => !active.some((v) => v.bed === b),
                                  ),
                                ),
                              },
                              {
                                name: "department",
                                label: "Khoa nhận",
                                type: "select",
                                required: true,
                                options: options(["Nội", "Ngoại", "Nhi"]),
                              },
                            ],
                          )
                        }
                      >
                        Chuyển khoa
                      </Button>
                      <Button
                        disabled={
                          !can("DOCTOR", "NURSE") || e.closed || !e.bed
                        }
                        onClick={() =>
                          command(
                            "Diễn biến điều trị / chăm sóc",
                            "/encounters/" + e.id + "/progress",
                            [
                              {
                                name: "text",
                                label: "Diễn biến / theo dõi / chăm sóc",
                                type: "textarea",
                                required: true,
                              },
                            ],
                          )
                        }
                      >
                        Ghi diễn biến
                      </Button>
                      <Button
                        disabled={
                          !can("RECEPTION") || !e.closed || e.archived
                        }
                        onClick={() =>
                          act("/encounters/" + e.id + "/archive")
                        }
                      >
                        Tiếp đón / hồ sơ lưu trữ BA
                      </Button>
                    </Space>
                    <Card title="Diễn biến điều trị" className="section">
                      <pre className="progress">
                        {e.progress || "Chưa có diễn biến."}
                      </pre>
                    </Card>
                  </>
                ),
              },
            ].filter((item) =>
              workspace === "admin" || workspace === "cashier"
                ? ["billing", "orders"].includes(item.key) ||
                  workspace === "admin"
                : workspace === "doctor"
                  ? ["exam", "orders", "prescriptions", "inpatient"].includes(
                      item.key,
                    )
                  : workspace === "reception" || workspace === "nurse"
                    ? ["inpatient", "orders"].includes(item.key)
                    : workspace === "technician"
                      ? item.key === "orders"
                      : workspace === "pharmacist"
                        ? item.key === "prescriptions"
                        : false,
            )}
          />
        </>
      )}
    </Drawer>
  );
}
