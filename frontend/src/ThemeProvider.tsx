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
      type="text"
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
            colorPrimary: dark ? "#5b9cf0" : "#1a5fb4",
            colorInfo: dark ? "#5b9cf0" : "#1a5fb4",
            colorSuccess: dark ? "#34d399" : "#0d7a64",
            colorWarning: dark ? "#f5b041" : "#b45309",
            colorError: dark ? "#f06565" : "#c42b2b",
            colorBgLayout: dark ? "#0e1724" : "#f2f6fa",
            colorBgContainer: dark ? "#152132" : "#ffffff",
            colorBgElevated: dark ? "#1a293e" : "#ffffff",
            colorText: dark ? "#eef3f9" : "#0f1e2e",
            colorTextSecondary: dark ? "#9fb2c8" : "#465a70",
            colorTextPlaceholder: dark ? "#7388a1" : "#7b8fa6",
            colorBorder: dark
              ? "rgba(238,243,249,0.13)"
              : "rgba(16,36,59,0.14)",
            colorBorderSecondary: dark
              ? "rgba(238,243,249,0.08)"
              : "rgba(16,36,59,0.08)",
            controlHeight: 36,
            fontSize: 14,
            borderRadius: 8,
            borderRadiusLG: 12,
            borderRadiusSM: 6,
            boxShadow: dark
              ? "none"
              : "0 1px 2px rgba(16, 36, 59, 0.05)",
            boxShadowSecondary: dark
              ? "0 10px 28px rgba(0, 0, 0, 0.52)"
              : "0 10px 28px rgba(16, 36, 59, 0.09)",
            fontFamily:
              '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          },
          components: {
            Layout: {
              bodyBg: "transparent",
              headerBg: "transparent",
              siderBg: "transparent",
            },
            Card: {
              borderRadiusLG: 12,
              paddingLG: 20,
            },
            Table: {
              borderRadius: 10,
              headerBg: dark ? "#111c2b" : "#f5f8fc",
              rowHoverBg: dark ? "#1b2b40" : "#f8fafd",
            },
            Menu: {
              itemBorderRadius: 8,
              itemHeight: 36,
            },
            Button: {
              borderRadius: 8,
              controlHeight: 36,
              primaryShadow: "none",
              defaultShadow: "none",
            },
            Input: {
              borderRadius: 8,
              controlHeight: 36,
            },
            Select: {
              borderRadius: 8,
              controlHeight: 36,
            },
            Modal: {
              borderRadiusLG: 16,
            },
            Tabs: {
              itemSelectedColor: dark ? "#5b9cf0" : "#1a5fb4",
              inkBarColor: dark ? "#5b9cf0" : "#1a5fb4",
            },
          },
        }}
      >
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
