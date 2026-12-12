import { useEffect, useState } from "react";
import { ThemeToggle } from "./ThemeProvider";
import { App, Button, Form, Input, Select } from "antd";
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
} from "@ant-design/icons";
import { api, useAuth, loginSSO, pingBackendHealth } from "./api";
import { HisLogoMark } from "./ClinicalShell";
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
    [slowLogin, setSlowLogin] = useState(false),
    [serverState, setServerState] = useState<"idle" | "waking" | "ready">(
      "idle",
    ),
    [form] = Form.useForm();
  const auth = useAuth(),
    { message } = App.useApp();

  // Wake cold-started free-tier backend immediately when user lands on login screen
  useEffect(() => {
    let cancelled = false;
    const slowTimer = setTimeout(() => {
      if (!cancelled) setServerState((s) => (s === "idle" ? "waking" : s));
    }, 1500);
    (async () => {
      for (let attempt = 0; attempt < 4 && !cancelled; attempt++) {
        const up = await pingBackendHealth(18000);
        if (up) {
          if (!cancelled) {
            clearTimeout(slowTimer);
            setServerState((s) => (s === "waking" ? "ready" : "idle"));
          }
          return;
        }
        if (!cancelled) setServerState("waking");
        await new Promise((r) => setTimeout(r, 1500));
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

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
      note: "Lịch khám & hồ sơ",
      icon: <UserOutlined />,
    },
  ];

  const activeRole = roles.find((r) => r.key === role);

  return (
    <div className="care-login">
      <header>
        <div className="care-brand">
          <HisLogoMark />
          <strong>HIS One</strong>
        </div>
        <span className="login-header-meta">Hệ thống quản lý bệnh viện</span>
        <ThemeToggle />
      </header>

      <main>
        <section className="login-role-section">
          <div className="login-hero-copy">
            <h1>Hồ sơ bệnh án thống nhất cho toàn bệnh viện</h1>
            <p>
              Tiếp đón, khám ngoại trú, cận lâm sàng, nội trú, dược và viện phí
              vận hành đồng bộ trên một hồ sơ lâm sàng duy nhất.
            </p>
          </div>

          {/* Craft Moment: Clinical Dossier & Vitals Telemetry Card */}
          <div
            className="clinical-dossier-preview"
            aria-label="Mô phỏng phiếu theo dõi lâm sàng"
          >
            <div className="dossier-head">
              <div className="dossier-patient">
                <span className="dossier-code">NB00142</span>
                <div>
                  <div className="dossier-name">Trần Minh Khoa</div>
                  <div className="dossier-room">Nội tổng hợp · BHYT 80%</div>
                </div>
              </div>
              <span className="dossier-status">Đang theo dõi</span>
            </div>

            <div className="dossier-ecg-stage">
              <div className="dossier-ecg-head">
                <span>Lead II · Nhịp xoang đều</span>
                <span>25 mm/s · 10 mm/mV</span>
              </div>
              <svg
                className="dossier-ecg-svg"
                viewBox="0 0 560 56"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M0 32 L48 32 L56 28 L64 32 L82 32 L87 36 L94 8 L101 46 L108 32 L124 32 L134 24 L146 32 L192 32 L200 28 L208 32 L226 32 L231 36 L238 8 L245 46 L252 32 L268 32 L278 24 L290 32 L336 32 L344 28 L352 32 L370 32 L375 36 L382 8 L389 46 L396 32 L412 32 L422 24 L434 32 L480 32 L488 28 L496 32 L514 32 L519 36 L526 8 L533 46 L540 32 L560 32"
                  fill="none"
                  stroke="var(--clinical-teal)"
                  strokeWidth="1.85"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="dossier-vitals-row">
              <div className="dossier-vital">
                <span>Huyết áp</span>
                <strong>118/76</strong>
                <small>mmHg</small>
              </div>
              <div className="dossier-vital">
                <span>Nhịp tim</span>
                <strong>72</strong>
                <small>lần/phút</small>
              </div>
              <div className="dossier-vital">
                <span>SpO₂</span>
                <strong>99%</strong>
                <small>Khí phòng</small>
              </div>
              <div className="dossier-vital">
                <span>Nhiệt độ</span>
                <strong>36.7</strong>
                <small>°C</small>
              </div>
            </div>

            <div className="dossier-timeline">
              <div className="dossier-timeline-steps">
                <span className="dossier-step done">
                  <i /> Tiếp nhận
                </span>
                <span className="dossier-step done">
                  <i /> Khám lâm sàng
                </span>
                <span className="dossier-step done">
                  <i /> Cận lâm sàng
                </span>
                <span className="dossier-step">
                  <i /> Quyết toán
                </span>
              </div>
              <span className="mono">Đợt #1042</span>
            </div>
          </div>
        </section>

        <section className="login-form-section">
          <div className="login-form-head">
            <h2>Đăng nhập {activeRole ? `· ${activeRole.label}` : ""}</h2>
            <p>Chọn vai trò làm việc và xác thực tài khoản</p>
          </div>

          <div className="login-role-grid" role="group" aria-label="Chọn vai trò">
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

          <div className="login-divider" />

          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            initialValues={{
              username: initial,
              password: import.meta.env.DEV ? "Demo@123" : "",
            }}
            onFinish={async (v) => {
              setBusy(true);
              setSlowLogin(false);
              const slowHint = setTimeout(() => setSlowLogin(true), 2500);
              try {
                auth.set(
                  "",
                  [],
                  "Basic " + btoa(v.username + ":" + v.password),
                );
                const me = await api<{ username: string; roles: string[] }>(
                  "/me",
                  "GET",
                  undefined,
                  { timeoutMs: 25000, retries: 2, retryDelayMs: 1500 },
                );
                auth.set(
                  me.username,
                  me.roles,
                  useAuth.getState().authorization,
                );
                navigate("/" + defaultWorkspace(me.roles));
              } catch (e) {
                auth.set("", [], "");
                message.error((e as Error).message);
              } finally {
                clearTimeout(slowHint);
                setSlowLogin(false);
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
              {busy && slowLogin
                ? "Đang khởi động máy chủ, vui lòng chờ…"
                : "Vào không gian làm việc"}
            </Button>
          </Form>

          {serverState !== "idle" && (
            <div className={`login-server-status ${serverState}`}>
              <span className="login-server-dot" aria-hidden="true" />
              <span>
                {serverState === "ready"
                  ? "Máy chủ đã sẵn sàng"
                  : "Đang đánh thức máy chủ thực hành (~15–30s)…"}
              </span>
            </div>
          )}

          <Button
            className="login-sso"
            block
            onClick={() => loginSSO().catch((e) => message.error(e.message))}
          >
            Đăng nhập bằng SSO bệnh viện <ArrowRightOutlined />
          </Button>

          {import.meta.env.DEV && (
            <div className="login-dev-note">
              Môi trường thực hành · Mật khẩu mặc định <code>Demo@123</code>. Dữ
              liệu mô phỏng cho đồ án, không dùng cho điều trị thực tế.
            </div>
          )}
        </section>
      </main>

      <footer>
        <span>HIS One · Hồ sơ bệnh án điện tử</span>
        <span className="mono">
          Tiếp đón · Khám bệnh · Cận lâm sàng · Nội trú · Dược · Viện phí
        </span>
      </footer>
    </div>
  );
}
