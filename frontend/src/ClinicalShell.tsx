import { ThemeToggle } from "./ThemeProvider";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AutoComplete,
  Button,
  Drawer,
  Input,
  Menu,
  Select,
  Tooltip,
} from "antd";
import {
  SearchOutlined,
  MenuOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  ReloadOutlined,
  LogoutOutlined,
  QuestionCircleOutlined,
  CloseOutlined,
} from "@ant-design/icons";
import {
  workspaces,
  navigate as navigateRoute,
  type Workspace,
} from "./workspaces";

type Nav = { key: string; label: string; icon: ReactNode };

export function HisLogoMark() {
  return (
    <span className="care-brand-mark" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <path
          d="M5.75 1.5h2.5v4.25h4.25v2.5H8.25v4.25h-2.5V8.25H1.5v-2.5h4.25V1.5Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

export default function ClinicalShell({
  workspace,
  page,
  nav,
  username,
  isAdmin = false,
  searchOptions,
  onSearch,
  onSelect,
  onNavigate,
  onRefresh,
  onLogout,
  loading,
  offline,
  children,
}: {
  workspace: Workspace;
  page: string;
  nav: Nav[];
  username: string;
  isAdmin?: boolean;
  searchOptions: { value: string; label: string }[];
  onSearch: (value: string) => void;
  onSelect: (value: string) => void;
  onNavigate: (page: string) => void;
  onRefresh: () => void;
  onLogout: () => void;
  loading: boolean;
  offline: boolean;
  children: ReactNode;
}) {
  const [mobileNav, setMobileNav] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("his-nav-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [search, setSearch] = useState("");
  const [recent, setRecent] = useState<string[]>([page]);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem("his-nav-collapsed", String(collapsed));
    } catch {}
  }, [collapsed]);

  useEffect(() => {
    setRecent((old) => (old.includes(page) ? old : [...old.slice(-4), page]));
  }, [page]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const navigate = (key: string) => {
    onNavigate(key);
    setMobileNav(false);
  };

  const financePharmacyKeys = [
    "cashier",
    "advances",
    "refunds",
    "reconciliation",
    "pharmacy",
    "stock",
    "returns",
    "support",
    "bloodrequests",
    "bloodreturns",
    "meals",
  ];
  const adminKeys = [
    "reports",
    "audit",
    "system",
    "permissions",
    "catalogs",
    "guide",
  ];
  const clinicalItems = nav.filter(
    (n) => !financePharmacyKeys.includes(n.key) && !adminKeys.includes(n.key),
  );
  const financePharmacyItems = nav.filter((n) =>
    financePharmacyKeys.includes(n.key),
  );
  const adminItems = nav.filter((n) => adminKeys.includes(n.key));
  const workspaceOptions = (Object.keys(workspaces) as Workspace[]).map(
    (key) => ({
      value: key,
      label: workspaces[key].title,
    }),
  );

  const renderMenu = (items: Nav[]) => (
    <Menu
      mode="inline"
      inlineCollapsed={collapsed && !mobileNav}
      selectedKeys={[page]}
      items={items.map((item) => ({
        key: item.key,
        icon: item.icon,
        label: item.label,
        title: item.label,
      }))}
      onClick={({ key }) => navigate(key)}
    />
  );

  const navigation = (isMobile = false) => (
    <>
      <div className="care-brand-row">
        <a
          href={"/" + workspace}
          onClick={(e) => {
            e.preventDefault();
            navigate("overview");
          }}
          className="care-brand"
        >
          <HisLogoMark />
          <strong>HIS One</strong>
        </a>
        {!isMobile && (
          <Tooltip
            title={
              collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"
            }
          >
            <button
              type="button"
              className="care-collapse-btn"
              aria-label={
                collapsed
                  ? "Mở rộng thanh điều hướng"
                  : "Thu gọn thanh điều hướng"
              }
              onClick={() => setCollapsed((v) => !v)}
            >
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </button>
          </Tooltip>
        )}
      </div>

      <div className="hospital">
        <span>Không gian làm việc</span>
        <strong>{workspaces[workspace].title}</strong>
        {isAdmin && (
          <Select
            size="small"
            aria-label="Chuyển không gian vai trò"
            className="care-workspace-switch"
            value={workspace}
            options={workspaceOptions}
            onChange={(next) => {
              navigateRoute("/" + next);
              setMobileNav(false);
            }}
          />
        )}
      </div>

      <div className="care-nav-scroll">
        {clinicalItems.length > 0 && (
          <>
            <div className="care-nav-label">Khám & điều trị</div>
            {renderMenu(clinicalItems)}
          </>
        )}
        {financePharmacyItems.length > 0 && (
          <>
            <div className="care-nav-label">Viện phí, dược & hỗ trợ</div>
            {renderMenu(financePharmacyItems)}
          </>
        )}
        {adminItems.length > 0 && (
          <>
            <div className="care-nav-label">Quản trị & hệ thống</div>
            {renderMenu(adminItems)}
          </>
        )}
      </div>

      <div className="care-nav-bottom">
        <span
          className={offline ? "care-connection offline" : "care-connection"}
          title={
            offline
              ? "Mất kết nối máy chủ"
              : loading
                ? "Đang đồng bộ"
                : "Kết nối trực tuyến"
          }
        >
          <span className="care-connection-text">
            {offline
              ? "Mất kết nối máy chủ"
              : loading
                ? "Đang đồng bộ"
                : "Đã đồng bộ"}
          </span>
        </span>
        <small>HIS One · v1.0</small>
      </div>
    </>
  );

  return (
    <div
      className={`care-app workspace-${workspace}${collapsed ? " is-collapsed" : ""}`}
    >
      <a className="skip-link" href="#care-main">
        Đến nội dung chính
      </a>
      <aside className="care-sidebar">{navigation(false)}</aside>
      <Drawer
        open={mobileNav}
        onClose={() => setMobileNav(false)}
        placement="left"
        width={276}
        title="Điều hướng"
        closable={{ "aria-label": "Đóng điều hướng" }}
        className="care-mobile-nav"
        styles={{
          body: {
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          },
        }}
      >
        {navigation(true)}
      </Drawer>
      <div className="care-main-column">
        <header className="topbar care-topbar">
          <div className="care-header-title">
            <Button
              className="care-nav-toggle"
              type="text"
              aria-label="Mở điều hướng"
              icon={<MenuOutlined />}
              onClick={() => setMobileNav(true)}
            />
            <span>
              {(() => {
                const raw = workspaces[workspace].title.replace(
                  /^Không gian\s+/i,
                  "",
                );
                return raw.charAt(0).toUpperCase() + raw.slice(1);
              })()}
            </span>
            <span className="care-header-separator">/</span>
            <strong>{nav.find((n) => n.key === page)?.label}</strong>
          </div>

          <AutoComplete
            value={search}
            options={searchOptions}
            className="care-global-search"
            onChange={(v) => {
              setSearch(v);
              onSearch(v);
            }}
            onSelect={(v) => {
              onSelect(v);
              setSearch("");
              onSearch("");
            }}
          >
            <Input
              ref={(ref) => {
                searchRef.current = ref?.input || null;
              }}
              prefix={<SearchOutlined />}
              suffix={<kbd>Ctrl K</kbd>}
              aria-label="Tìm chức năng hoặc người bệnh"
              placeholder="Tìm kiếm"
            />
          </AutoComplete>

          <div className="care-header-tools">
            <ThemeToggle />
            <Tooltip title="Cập nhật dữ liệu">
              <Button
                type="text"
                aria-label="Làm mới dữ liệu"
                icon={<ReloadOutlined />}
                loading={loading}
                onClick={onRefresh}
              />
            </Tooltip>
            <Tooltip title="Hướng dẫn">
              <Button
                type="text"
                aria-label="Hướng dẫn sử dụng"
                icon={<QuestionCircleOutlined />}
                onClick={() => navigate("guide")}
              />
            </Tooltip>
            <div className="care-user-chip">
              <span className="care-user-avatar">
                {username.charAt(0).toUpperCase()}
              </span>
              <span className="care-user-name">{username}</span>
            </div>
            <Tooltip title="Đăng xuất">
              <Button
                type="text"
                aria-label="Thoát"
                icon={<LogoutOutlined />}
                onClick={onLogout}
              />
            </Tooltip>
          </div>
        </header>

        <nav className="care-open-tabs" aria-label="Màn hình đang mở">
          {recent.map((key) => (
            <div
              className={
                key === page ? "care-open-tab active" : "care-open-tab"
              }
              key={key}
            >
              <button
                onClick={() => navigate(key)}
                aria-current={key === page ? "page" : undefined}
              >
                {nav.find((n) => n.key === key)?.icon}
                <span>{nav.find((n) => n.key === key)?.label}</span>
              </button>
              {recent.length > 1 && (
                <button
                  className="care-tab-close"
                  aria-label={
                    "Đóng tab " + nav.find((n) => n.key === key)?.label
                  }
                  onClick={() => {
                    const next = recent.filter((k) => k !== key);
                    setRecent(next);
                    if (page === key) navigate(next[next.length - 1]);
                  }}
                >
                  <CloseOutlined />
                </button>
              )}
            </div>
          ))}
          <span className="care-date">
            {new Date().toLocaleDateString("vi-VN", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })}
          </span>
        </nav>

        <main id="care-main" className="main-content care-content">
          {children}
        </main>
      </div>
    </div>
  );
}
