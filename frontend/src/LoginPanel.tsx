import { useState } from "react";
import { ThemeToggle } from "./ThemeProvider";
import { App, Button, Form, Input, Select, Alert } from "antd";
import {
  ArrowRightOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  TeamOutlined,
  ExperimentOutlined,
  WalletOutlined,
  SafetyCertificateOutlined,
  AppstoreOutlined,
  HeartOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import { api, useAuth, loginSSO } from "./api";
import {
  defaultWorkspace,
  navigate,
  retiredRoutes,
  workspaces,
} from "./workspaces";

export default function LoginPanel() {
  const raw = location.pathname.split("/")[1],
    route = retiredRoutes[raw] || raw;
  const initial =
    route === "client" ? "patient" : route in workspaces ? route : "admin";
  const [role, setRole] = useState(initial),
    [busy, setBusy] = useState(false),
    [form] = Form.useForm();
  const auth = useAuth(),
    { message } = App.useApp();

  const roles = [
    {
      key: "doctor",
      label: "Bác sĩ",
      note: "Khám bệnh & điều trị",
      icon: <MedicineBoxOutlined />,
    },
    {
      key: "nurse",
      label: "Điều dưỡng",
      note: "Chăm sóc tại khoa",
      icon: <HeartOutlined />,
    },
    {
      key: "reception",
      label: "Tiếp đón",
      note: "Tiếp nhận & lịch hẹn",
      icon: <TeamOutlined />,
    },
    {
      key: "cashier",
      label: "Thu ngân",
      note: "Viện phí & chứng từ",
      icon: <WalletOutlined />,
    },
    {
      key: "technician",
      label: "Kỹ thuật viên",
      note: "Cận lâm sàng",
      icon: <ExperimentOutlined />,
    },
    {
      key: "pharmacist",
      label: "Dược",
      note: "Kho & cấp phát thuốc",
      icon: <SafetyCertificateOutlined />,
    },
    {
      key: "admin",
      label: "Quản trị",
      note: "Điều hành toàn viện",
      icon: <AppstoreOutlined />,
    },
    {
      key: "patient",
      label: "Người bệnh",
      note: "Lịch khám & hồ sơ cá nhân",
      icon: <UserOutlined />,
    },
  ];

  return (
    <div className="care-login">
      <header>
        <div className="care-brand">
          <span>✚</span>
          <strong>
            HIS<span>One</span>
          </strong>
        </div>
        <span>Hệ thống quản lý bệnh viện · Clinical Glass Workspace</span>
        <ThemeToggle />
      </header>
      <main>
        <section className="login-role-section">
          <span className="care-overline">KHÔNG GIAN LÀM VIỆC</span>
          <h1>
            Công việc rõ ràng.
            <br />
            Chăm sóc liền mạch.
          </h1>
          <p>
            Một hồ sơ y tế xuyên suốt từ tiếp đón, khám ngoại trú, cận lâm sàng,
            điều trị nội trú đến viện phí và cấp phát thuốc.
          </p>
          <div className="login-highlights">
            <span className="login-highlight-pill">
              <CheckCircleOutlined /> Phân quyền 8 vai trò
            </span>
            <span className="login-highlight-pill">
              <CheckCircleOutlined /> Đồng bộ SSE realtime
            </span>
            <span className="login-highlight-pill">
              <CheckCircleOutlined /> Đối soát MoMo & VNPay
            </span>
          </div>
          <div className="login-stats-strip">
            <div className="login-stat">
              <strong>8 vai trò</strong>
              <span>Không gian chuyên biệt</span>
            </div>
            <div className="login-stat">
              <strong>100%</strong>
              <span>Hồ sơ & chứng từ số hoá</span>
            </div>
            <div className="login-stat">
              <strong>24/7</strong>
              <span>Giám sát & cảnh báo live</span>
            </div>
          </div>
          <div className="login-role-grid">
            {roles.map((r) => (
              <button
                key={r.key}
                type="button"
                className={r.key === role ? "selected" : ""}
                aria-pressed={r.key === role}
                onClick={() => {
                  setRole(r.key);
                  form.setFieldValue("username", r.key);
                }}
              >
                <span>{r.icon}</span>
                <div>
                  <strong>{r.label}</strong>
                  <small>{r.note}</small>
                </div>
                {r.key === role && <span className="role-check">✓</span>}
              </button>
            ))}
          </div>
        </section>
        <section className="login-form-section">
          <div className="login-selected-icon">
            {roles.find((r) => r.key === role)?.icon}
          </div>
          <span className="care-overline">
            {roles.find((r) => r.key === role)?.label}
          </span>
          <h2>Đăng nhập HIS</h2>
          <p>Tiếp tục công việc trong không gian của bạn.</p>
          <Form
            form={form}
            layout="vertical"
            initialValues={{
              username: initial,
              password: import.meta.env.DEV ? "Demo@123" : "",
            }}
            onFinish={async (v) => {
              setBusy(true);
              try {
                auth.set(
                  "",
                  [],
                  "Basic " + btoa(v.username + ":" + v.password),
                );
                const me = await api<{ username: string; roles: string[] }>(
                  "/me",
                );
                auth.set(
                  me.username,
                  me.roles,
                  useAuth.getState().authorization,
                );
                navigate("/" + defaultWorkspace(me.roles));
              } catch (e) {
                auth.logout();
                message.error((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Form.Item
              name="username"
              label="Tài khoản"
              rules={[{ required: true, message: "Nhập tài khoản" }]}
            >
              <Select
                onChange={(v) => setRole(v === "patient2" ? "patient" : v)}
                options={[
                  ...roles.map((r) => ({
                    value: r.key,
                    label: r.key + " · " + r.label,
                  })),
                  { value: "patient2", label: "patient2 · Người bệnh thứ hai" },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="password"
              label="Mật khẩu"
              rules={[{ required: true, message: "Nhập mật khẩu" }]}
            >
              <Input.Password autoComplete="current-password" />
            </Form.Item>
            <Button
              type="primary"
              block
              htmlType="submit"
              size="large"
              loading={busy}
            >
              Vào không gian làm việc →
            </Button>
          </Form>
          <Button
            className="login-sso"
            block
            onClick={() => loginSSO().catch((e) => message.error(e.message))}
          >
            Đăng nhập tài khoản bệnh viện (SSO) <ArrowRightOutlined />
          </Button>
          {import.meta.env.DEV && (
            <Alert
              showIcon
              type="info"
              message="Tài khoản thực hành (chế độ phát triển)"
              description="Mật khẩu Demo@123. Dữ liệu dùng cho đồ án, không phải hồ sơ điều trị thực tế."
            />
          )}
        </section>
      </main>
      <footer>
        Một hồ sơ xuyên suốt · Tiếp đón — Khám bệnh — Điều trị — Viện phí
      </footer>
    </div>
  );
}
