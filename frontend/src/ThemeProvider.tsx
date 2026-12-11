import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Button, ConfigProvider, theme } from "antd";
import { SunOutlined, MoonOutlined } from "@ant-design/icons";
import viVN from "antd/locale/vi_VN";

type Mode = "light" | "dark";
const ThemeContext = createContext({ mode: "light" as Mode, toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);

export function ThemeToggle() {
  const { mode, toggle } = useTheme();
  return (
    <Button
      className="theme-toggle"
      shape="circle"
      onClick={toggle}
      aria-label={mode === "light" ? "Bật giao diện tối" : "Bật giao diện sáng"}
      title={
        mode === "light"
          ? "Chuyển sang giao diện tối"
          : "Chuyển sang giao diện sáng"
      }
      icon={mode === "light" ? <MoonOutlined /> : <SunOutlined />}
    />
  );
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>(() => {
    try {
      const saved = localStorage.getItem("his-theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
    try {
      localStorage.setItem("his-theme", mode);
    } catch {}
  }, [mode]);

  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (
        e.key === "his-theme" &&
        (e.newValue === "light" || e.newValue === "dark")
      )
        setMode(e.newValue);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const dark = mode === "dark";

  return (
    <ThemeContext.Provider
      value={{
        mode,
        toggle: () => setMode((v) => (v === "light" ? "dark" : "light")),
      }}
    >
      <ConfigProvider
        locale={viVN}
        theme={{
          algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
          token: {
            colorPrimary: dark ? "#2dd4bf" : "#0d9488",
            colorInfo: dark ? "#60a5fa" : "#3b82f6",
            colorSuccess: dark ? "#34d399" : "#10b981",
            colorWarning: dark ? "#fbbf24" : "#f59e0b",
            colorError: dark ? "#f87171" : "#ef4444",
            colorBgLayout: "transparent",
            colorBgContainer: dark ? "#0f172a" : "#ffffff",
            colorBgElevated: dark ? "#111827" : "#ffffff",
            colorText: dark ? "#e6eaf2" : "#0f172a",
            colorTextSecondary: dark ? "#94a3b8" : "#475569",
            colorTextPlaceholder: dark ? "#64748b" : "#94a3b8",
            colorBorder: dark ? "rgba(148,163,184,0.22)" : "#e2e8f0",
            colorBorderSecondary: dark ? "rgba(148,163,184,0.12)" : "#eef2f6",
            controlHeight: 36,
            fontSize: 14,
            borderRadius: 10,
            borderRadiusLG: 16,
            borderRadiusSM: 8,
            boxShadow: dark
              ? "0 2px 12px rgba(0, 0, 0, 0.35)"
              : "0 1px 2px rgba(15, 23, 42, 0.04)",
            boxShadowSecondary: dark
              ? "0 14px 36px rgba(0, 0, 0, 0.55)"
              : "0 12px 32px -12px rgba(15, 23, 42, 0.14)",
            fontFamily:
              '"Inter Variable", "Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
          },
          components: {
            Layout: {
              bodyBg: "transparent",
              headerBg: "transparent",
              siderBg: "transparent",
            },
            Card: {
              borderRadiusLG: 16,
            },
            Table: {
              borderRadius: 12,
              headerBg: dark ? "rgba(30,41,59,0.55)" : "#f8fafc",
              rowHoverBg: dark ? "rgba(51,65,85,0.45)" : "#f1f5f9",
            },
            Menu: {
              itemBorderRadius: 10,
              itemHeight: 38,
            },
            Button: {
              borderRadius: 10,
              controlHeight: 36,
            },
            Input: {
              borderRadius: 10,
              controlHeight: 36,
            },
            Select: {
              borderRadius: 10,
              controlHeight: 36,
            },
            Modal: {
              borderRadiusLG: 20,
            },
            Tabs: {
              itemSelectedColor: dark ? "#2dd4bf" : "#0d9488",
              inkBarColor: dark ? "#2dd4bf" : "#0d9488",
            },
          },
        }}
      >
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
