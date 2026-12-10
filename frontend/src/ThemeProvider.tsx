import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Button, ConfigProvider, theme } from "antd";
import { BulbOutlined, BulbFilled } from "@ant-design/icons";
import viVN from "antd/locale/vi_VN";
type Mode = "light" | "dark";
const ThemeContext = createContext({ mode: "light" as Mode, toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);
export function ThemeToggle() {
  const { mode, toggle } = useTheme();
  return (
    <Button
      className="theme-toggle"
      onClick={toggle}
      aria-label={mode === "light" ? "Bật giao diện tối" : "Bật giao diện sáng"}
      title={
        mode === "light"
          ? "Chuyển sang giao diện tối"
          : "Chuyển sang giao diện sáng"
      }
      icon={mode === "light" ? <BulbOutlined /> : <BulbFilled />}
    >
      <span>{mode === "light" ? "Tối" : "Sáng"}</span>
    </Button>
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
          algorithm:
            mode === "dark" ? theme.darkAlgorithm : theme.defaultAlgorithm,
          token: {
            colorPrimary: mode === "dark" ? "#60a5fa" : "#2563eb",
            colorInfo: mode === "dark" ? "#38bdf8" : "#0284c7",
            colorSuccess: mode === "dark" ? "#34d399" : "#0d9488",
            colorBgLayout: mode === "dark" ? "#0d1117" : "#f4f7fb",
            colorBgContainer: mode === "dark" ? "#151b23" : "#ffffff",
            colorBgElevated: mode === "dark" ? "#1c2430" : "#ffffff",
            colorText: mode === "dark" ? "#e6edf3" : "#0f172a",
            colorTextSecondary: mode === "dark" ? "#94a3b8" : "#475569",
            colorTextPlaceholder: mode === "dark" ? "#64748b" : "#94a3b8",
            colorBorder: mode === "dark" ? "#2a3441" : "#e2e8f0",
            colorBorderSecondary: mode === "dark" ? "#212a36" : "#eef2f6",
            controlHeight: 40,
            fontSize: 14,
            borderRadius: 10,
            borderRadiusLG: 16,
            borderRadiusSM: 8,
            boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)",
            boxShadowSecondary: "0 8px 24px rgba(15, 23, 42, 0.08)",
            fontFamily:
              '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
          },
        }}
      >
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
