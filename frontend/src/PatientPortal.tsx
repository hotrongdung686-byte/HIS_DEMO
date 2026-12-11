import { ThemeToggle } from "./ThemeProvider";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Layout,
  Menu,
  Button,
  Card,
  Typography,
  Table,
  Tag,
  Alert,
  Spin,
  Form,
  Input,
  Select,
  Modal,
  Descriptions,
  App,
} from "antd";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  HeartOutlined,
  IdcardOutlined,
  SafetyCertificateOutlined,
  WalletOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  MedicineBoxOutlined,
} from "@ant-design/icons";

import { api, useAuth, logoutSSO } from "./api";
import { money, labels } from "./types";
import HisAssistant from "./HisAssistant";
import type {
  Patient,
  Encounter,
  Appointment,
  Order,
  Prescription,
  Receipt,
} from "./types";
type Portal = {
  patient: Patient;
  encounters: Encounter[];
  appointments: Appointment[];
  results: Order[];
  prescriptions: Prescription[];
  receipts: Receipt[];
};
const statusTag = (s: string) => (
  <Tag
    color={
      ["COMPLETED", "CLOSED", "DISPENSED", "CHECKED_IN"].includes(s)
        ? "green"
        : ["CANCELLED", "NO_SHOW"].includes(s)
          ? "default"
          : ["WAITING", "PENDING", "BOOKED"].includes(s)
            ? "gold"
            : "blue"
    }
  >
    {labels[s] || s}
  </Tag>
);
export default function PatientPortal() {
  const auth = useAuth(),
    qc = useQueryClient(),
    { message } = App.useApp(),
    [page, setPage] = useState("home"),
    [booking, setBooking] = useState(false),
    [busy, setBusy] = useState(false),
    [form] = Form.useForm();
  const query = useQuery({
    queryKey: ["portal", auth.username],
    queryFn: () => api<Portal>("/portal/me"),
    refetchInterval: 60000,
  });
  const d = query.data;
  const nextAppointment = d?.appointments
    .filter(
      (a) =>
        a.status === "BOOKED" &&
        new Date(a.appointmentAt).getTime() >= Date.now(),
    )
    .sort(
      (a, b) =>
        new Date(a.appointmentAt).getTime() -
        new Date(b.appointmentAt).getTime(),
    )[0];
  const menus = [
    { key: "home", label: "Sức khỏe của tôi", icon: <HeartOutlined /> },
    { key: "appointments", label: "Lịch hẹn của tôi", icon: <CalendarOutlined /> },
    { key: "results", label: "Kết quả & lịch sử khám", icon: <ExperimentOutlined /> },
    { key: "prescriptions", label: "Đơn thuốc của tôi", icon: <MedicineBoxOutlined /> },
    { key: "bills", label: "Chi phí & chứng từ", icon: <WalletOutlined /> },
    { key: "profile", label: "Thông tin cá nhân", icon: <IdcardOutlined /> },
  ];
  async function cancel(id: number) {
    try {
      await api("/portal/appointments/" + id + "/cancel", "POST", {});
      await query.refetch();
      message.success("Đã hủy lịch hẹn");
    } catch (e) {
      message.error((e as Error).message);
    }
  }
  const upcomingAppointments = [...(d?.appointments || [])]
    .filter(
      (a) =>
        a.status === "BOOKED" &&
        new Date(a.appointmentAt).getTime() >= Date.now(),
    )
    .sort(
      (a, b) =>
        new Date(a.appointmentAt).getTime() -
        new Date(b.appointmentAt).getTime(),
    );
  const appointments = (compact = false) => (
    <Table
      rowKey="id"
      scroll={{ x: 680 }}
      dataSource={compact ? upcomingAppointments.slice(0, 3) : d?.appointments}
      pagination={compact ? false : { pageSize: 8 }}
      locale={{
        emptyText: compact
          ? "Bạn chưa có lịch hẹn sắp tới. Chọn Đặt lịch khám để bắt đầu."
          : "Chưa có lịch hẹn",
      }}
      columns={[
        {
          title: "Ngày giờ",
          render: (_, a) => new Date(a.appointmentAt).toLocaleString("vi-VN"),
        },
        { title: "Phòng khám", dataIndex: "room" },
        { title: "Nội dung", dataIndex: "reason" },
        {
          title: "Trạng thái",
          render: (_, a) => statusTag(a.status),
        },
        {
          title: "",
          render: (_, a) =>
            a.status === "BOOKED" && (
              <Button
                onClick={() =>
                  Modal.confirm({
                    title: "Hủy lịch hẹn này?",
                    onOk: () => cancel(a.id),
                  })
                }
              >
                Hủy lịch
              </Button>
            ),
        },
      ]}
    />
  );
  return (
    <Layout className="portal-shell">
      <Layout.Header className="portal-header">
        <a
          href="/client"
          className="portal-brand"
          onClick={(ev) => {
            ev.preventDefault();
            setPage("home");
          }}
        >
          ✚ HIS One <span>Cổng người bệnh</span>
        </a>
        <div className="patient-account">
          <ThemeToggle />
          <span className="patient-avatar">
            {(d?.patient.name || auth.username)
              .trim()
              .split(" ")
              .pop()
              ?.charAt(0)}
          </span>
          <div>
            <small>TÀI KHOẢN NGƯỜI BỆNH</small>
            <strong>{d?.patient.name || auth.username}</strong>
          </div>
        </div>
        <Button
          onClick={async () => {
            await auth.logout();
            qc.clear();
            logoutSSO();
          }}
        >
          Đăng xuất
        </Button>
      </Layout.Header>
      <Layout.Content className="portal-content">
        <div className="portal-context">
          <span>
            <b>Cổng người bệnh</b> /{" "}
            {page === "home"
              ? "Trang chủ"
              : menus.find((m) => m.key === page)?.label}
          </span>
          <span>
            {new Date().toLocaleDateString("vi-VN", {
              weekday: "long",
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })}
          </span>
        </div>
        {page !== "home" && (
          <div className="portal-subnav">
            <Button
              aria-label="Trang chủ"
              icon={<ArrowLeftOutlined aria-hidden="true" />}
              onClick={() => setPage("home")}
            >
              Trang chủ
            </Button>
            <Menu
              mode="horizontal"
              selectedKeys={[page]}
              items={menus.filter((m) => m.key !== "home")}
              onClick={({ key }) => setPage(key)}
            />
          </div>
        )}
        {query.isError ? (
          <Alert type="error" message={(query.error as Error).message} />
        ) : !d ? (
          <Spin />
        ) : (
          <>
            {page === "home" && (
              <>
                <section
                  className="patient-dashboard"
                  aria-label="Chức năng dành cho người bệnh"
                >
                  <div className="patient-welcome">
                    <div>
                      <span className="patient-eyebrow">
                        HIS · ĐỒNG HÀNH CÙNG SỨC KHỎE
                      </span>
                      <Typography.Title level={1}>
                        Xin chào, {d.patient.name}
                      </Typography.Title>
                      <p>Hôm nay, bạn cần chúng tôi hỗ trợ điều gì?</p>
                    </div>
                    <div className="patient-id">
                      Mã người bệnh
                      <strong>NB{String(d.patient.id).padStart(5, "0")}</strong>
                    </div>
                  </div>
                  <div className="patient-tiles">
                    {(
                      [
                        {
                          kind: "booking",
                          title: "Đặt lịch khám",
                          description: "Chọn phòng khám và thời gian phù hợp",
                          action: () => setBooking(true),
                        },
                        {
                          kind: "appointments",
                          title: "Lịch hẹn của tôi",
                          description: `${d.appointments.filter((a) => a.status === "BOOKED").length} lịch đang chờ · Xem và quản lý lịch hẹn`,
                          action: () => setPage("appointments"),
                        },
                        {
                          kind: "results",
                          title: "Kết quả khám",
                          description: "Lịch sử khám và kết quả cận lâm sàng",
                          action: () => setPage("results"),
                        },
                        {
                          kind: "prescriptions",
                          title: "Đơn thuốc của tôi",
                          description: "Xem thuốc và hướng dẫn sử dụng",
                          action: () => setPage("prescriptions"),
                        },
                        {
                          kind: "bills",
                          title: "Chi phí & chứng từ",
                          description: "Tra cứu chi phí, tạm ứng và phiếu thu",
                          action: () => setPage("bills"),
                        },
                        {
                          kind: "profile",
                          title: "Hồ sơ cá nhân",
                          description: "Thông tin người bệnh và thẻ BHYT",
                          action: () => setPage("profile"),
                        },
                      ] as const
                    ).map((tile) => (
                      <button
                        key={tile.kind}
                        className="patient-tile"
                        aria-label={tile.title}
                        onClick={tile.action}
                      >
                        <span className={`patient-tile-art tone-${tile.kind}`}>
                          {
                            {
                              booking: <CalendarOutlined />,
                              appointments: <ClockCircleOutlined />,
                              results: <ExperimentOutlined />,
                              prescriptions: <MedicineBoxOutlined />,
                              bills: <WalletOutlined />,
                              profile: <IdcardOutlined />,
                            }[tile.kind]
                          }
                        </span>
                        <span className="patient-tile-footer">
                          <span className="patient-tile-copy">
                            <strong>{tile.title}</strong>
                            <small>{tile.description}</small>
                          </span>
                          <span className="patient-tile-arrow">
                            <ArrowRightOutlined />
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
                <div className="patient-journey" aria-label="Quy trình khám bệnh nhanh">
                  {[
                    {
                      icon: <CalendarOutlined />,
                      title: "1. Đặt lịch & Tiếp đón",
                      note: "Chọn phòng khám hoặc lấy số tại quầy",
                    },
                    {
                      icon: <MedicineBoxOutlined />,
                      title: "2. Bác sĩ thăm khám",
                      note: "Khám lâm sàng, chỉ định xét nghiệm / CĐHA",
                    },
                    {
                      icon: <ExperimentOutlined />,
                      title: "3. Thực hiện & Viện phí",
                      note: "Thanh toán, lấy mẫu và trả kết quả tự động",
                    },
                    {
                      icon: <SafetyCertificateOutlined />,
                      title: "4. Nhận thuốc & Theo dõi",
                      note: "Xem đơn thuốc, chứng từ và lịch tái khám",
                    },
                  ].map((step) => (
                    <div className="patient-journey-step" key={step.title}>
                      <span className="patient-journey-icon">{step.icon}</span>
                      <div>
                        <strong>{step.title}</strong>
                        <small>{step.note}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="patient-summary">
                  {[
                    {
                      label: "Lịch hẹn đang chờ",
                      value: d.appointments.filter((a) => a.status === "BOOKED")
                        .length,
                      icon: <CalendarOutlined />,
                    },
                    {
                      label: "Đợt khám của tôi",
                      value: d.encounters.length,
                      icon: <MedicineBoxOutlined />,
                    },
                    {
                      label: "Kết quả đã trả",
                      value: d.results.length,
                      icon: <FileTextOutlined />,
                    },
                    {
                      label: "Tạm ứng còn dư",
                      value: money(
                        d.encounters.reduce((s, e) => s + e.depositBalance, 0),
                      ),
                      icon: <WalletOutlined />,
                    },
                  ].map((stat) => (
                    <div className="patient-summary-item" key={stat.label}>
                      <span className="patient-summary-icon">{stat.icon}</span>
                      <div>
                        <small>{stat.label}</small>
                        <strong>{stat.value}</strong>
                      </div>
                    </div>
                  ))}
                </div>
                {nextAppointment && (
                  <div className="portal-next-visit">
                    <CalendarOutlined />
                    <div>
                      <strong>Lịch hẹn sắp tới · {nextAppointment.room}</strong>
                      <small>
                        {new Date(nextAppointment.appointmentAt).toLocaleString(
                          "vi-VN",
                        )}
                      </small>
                    </div>
                    <Button onClick={() => setPage("appointments")}>
                      Xem lịch hẹn
                    </Button>
                  </div>
                )}
                <Card
                  title="Lịch hẹn sắp tới"
                  extra={
                    <Button type="link" onClick={() => setPage("appointments")}>
                      Xem tất cả <ArrowRightOutlined />
                    </Button>
                  }
                >
                  {appointments(true)}
                </Card>
              </>
            )}
            {page === "appointments" && (
              <Card
                title="Lịch hẹn của tôi"
                extra={
                  <Button type="primary" onClick={() => setBooking(true)}>
                    Đặt lịch khám
                  </Button>
                }
              >
                {appointments()}
              </Card>
            )}
            {page === "results" && (
              <>
                <Card title="Lịch sử khám">
                  <Table
                    rowKey="id"
                    scroll={{ x: "max-content" }}
                    dataSource={d.encounters}
                    columns={[
                      { title: "Đợt", dataIndex: "id" },
                      {
                        title: "Ngày khám",
                        render: (_, e) =>
                          new Date(e.createdAt).toLocaleDateString("vi-VN"),
                      },
                      { title: "Phòng", dataIndex: "room" },
                      { title: "Chẩn đoán", dataIndex: "diagnosis" },
                      { title: "Hẹn khám", dataIndex: "followup" },
                      {
                        title: "Trạng thái",
                        render: (_, e) => statusTag(e.status),
                      },
                    ]}
                  />
                </Card>
                <Card title="Kết quả đã được trả" className="section">
                  <Table
                    rowKey="id"
                    scroll={{ x: "max-content" }}
                    dataSource={d.results}
                    columns={[
                      { title: "Dịch vụ", dataIndex: "name" },
                      { title: "Kết quả", dataIndex: "resultText" },
                      { title: "Đợt", dataIndex: "encounterId" },
                    ]}
                  />
                </Card>
              </>
            )}
            {page === "prescriptions" && (
              <Card title="Đơn thuốc của tôi">
                <Alert
                  type="warning"
                  message="Đơn thuốc giả lập, không sử dụng để điều trị."
                />
                <Table
                  rowKey="id"
                  scroll={{ x: "max-content" }}
                  dataSource={d.prescriptions}
                  columns={[
                    { title: "Thuốc", dataIndex: "name" },
                    { title: "Số lượng", dataIndex: "quantity" },
                    { title: "Ghi chú", dataIndex: "instruction" },
                    {
                      title: "Trạng thái",
                      render: (_, r) => statusTag(r.status),
                    },
                  ]}
                />
              </Card>
            )}
            {page === "bills" && (
              <Card title="Chi phí & chứng từ của tôi">
                <Table
                  rowKey="id"
                  scroll={{ x: "max-content" }}
                  dataSource={d.receipts}
                  columns={[
                    { title: "Phiếu", dataIndex: "id" },
                    { title: "Loại", render: (_, r) => labels[r.type] },
                    {
                      title: "Ngày",
                      render: (_, r) =>
                        new Date(r.createdAt).toLocaleString("vi-VN"),
                    },
                    { title: "Số tiền", render: (_, r) => money(r.amount) },
                  ]}
                />
                <p className="muted">
                  Thanh toán và hoàn tiền được thực hiện tại quầy thu ngân. Cổng
                  chưa hỗ trợ thanh toán trực tuyến.
                </p>
              </Card>
            )}
            {page === "profile" && (
              <Card title="Thông tin cá nhân">
                <Descriptions
                  bordered
                  column={{ xs: 1, sm: 2, md: 3 }}
                  items={[
                    { key: "id", label: "Mã NB", children: d.patient.id },
                    { key: "name", label: "Họ tên", children: d.patient.name },
                    {
                      key: "year",
                      label: "Năm sinh",
                      children: d.patient.birthYear,
                    },
                    {
                      key: "phone",
                      label: "Điện thoại",
                      children: d.patient.phone || "Chưa ghi nhận",
                    },
                    {
                      key: "allergy",
                      label: "Dị ứng",
                      children: d.patient.allergy,
                    },
                    {
                      key: "insurance",
                      label: "Thẻ BHYT",
                      children: d.patient.insuranceNumber,
                    },
                  ]}
                />
                <p className="muted">
                  Liên hệ bộ phận tiếp đón để điều chỉnh thông tin hồ sơ.
                </p>
              </Card>
            )}
          </>
        )}
        <div className="portal-privacy-note">
          <SafetyCertificateOutlined />
          Chỉ hiển thị hồ sơ liên kết với tài khoản của bạn · Dữ liệu thực hành
          HIS Demo
        </div>
      </Layout.Content>
      <HisAssistant
        patient
        onNavigate={(key) => {
          if (menus.some((m) => m.key === key)) setPage(key);
        }}
      />
      <Modal
        title="Đặt lịch khám"
        open={booking}
        onCancel={() => setBooking(false)}
        okText="Xác nhận đặt lịch"
        confirmLoading={busy}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v) => {
            setBusy(true);
            try {
              await api("/portal/appointments", "POST", {
                ...v,
                appointmentAt: new Date(v.appointmentAt).toISOString(),
              });
              await query.refetch();
              setBooking(false);
              form.resetFields();
              message.success("Đặt lịch thành công");
            } catch (e) {
              message.error((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Form.Item
            name="room"
            label="Phòng khám"
            rules={[{ required: true }]}
          >
            <Select
              options={["Nội tổng hợp", "Ngoại tổng hợp", "Nhi"].map((v) => ({
                value: v,
                label: v,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="appointmentAt"
            label="Thời gian"
            rules={[{ required: true }]}
          >
            <Input
              type="datetime-local"
              min={new Date(
                Date.now() - new Date().getTimezoneOffset() * 60000,
              )
                .toISOString()
                .slice(0, 16)}
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Lý do khám"
            rules={[{ required: true }]}
          >
            <Input.TextArea />
          </Form.Item>
        </Form>
      </Modal>
    </Layout>
  );
}
