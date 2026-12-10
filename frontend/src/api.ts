import { create } from "zustand";
import Keycloak from "keycloak-js";
type Auth = {
  username: string;
  roles: string[];
  authorization: string;
  set: (username: string, roles: string[], authorization: string) => void;
  logout: () => Promise<void>;
};
export const useAuth = create<Auth>((set) => ({
  username: "",
  roles: [],
  authorization: "",
  set: (username, roles, authorization) =>
    set({ username, roles, authorization }),
  logout: async () => {
    try {
      await api("/analytics/session", "DELETE");
    } catch {
      /* Expired sessions are also revoked by their short server TTL. */
    }
    set({ username: "", roles: [], authorization: "" });
  },
}));
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch("/api" + path, {
      method,
      signal: controller.signal,
      headers: {
        Authorization: useAuth.getState().authorization,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      let text = "Không thể thực hiện thao tác";
      if (response.status === 401)
        text = "Sai tài khoản hoặc phiên đã hết hạn";
      else if (response.status === 403)
        text = "Bạn không có quyền thực hiện thao tác này";
      else if ([502, 503, 504].includes(response.status))
        text = "Chưa kết nối được máy chủ backend. Vui lòng kiểm tra backend đã khởi động.";
      try {
        const raw = await response.text();
        if (raw) {
          const e = JSON.parse(raw);
          if (e.message) text = String(e.message);
          else if (e.error && ![401, 403].includes(response.status))
            text = String(e.error);
        } else if (response.status >= 500) {
          text = "Chưa kết nối được máy chủ backend. Vui lòng kiểm tra backend đã khởi động.";
        }
      } catch {
        if (response.status >= 500)
          text = "Chưa kết nối được máy chủ backend. Vui lòng kiểm tra backend đã khởi động.";
      }
      throw Error(text);
    }
    if (
      response.status === 204 ||
      response.headers.get("content-length") === "0"
    )
      return undefined as T;
    const text = await response.text();
    return text ? JSON.parse(text) : undefined;
  } catch (error) {
    if (controller.signal.aborted)
      throw Error(
        path.startsWith("/assistant/")
          ? "Trợ lý chưa phản hồi sau 45 giây. Câu hỏi được giữ lại để bạn thử gửi lại."
          : "Yêu cầu chưa phản hồi sau 45 giây. Kiểm tra trạng thái trước khi thử lại, đặc biệt với thanh toán.",
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
let keycloak: Keycloak | undefined;
export async function loginSSO() {
  const env = import.meta.env;
  keycloak ??= new Keycloak({
    url: env.VITE_KEYCLOAK_URL || "http://localhost:8180",
    realm: "his",
    clientId: "his-frontend",
  });
  const authenticated = await keycloak.init({
    onLoad: "login-required",
    responseMode: "query",
    pkceMethod: "S256",
    checkLoginIframe: false,
  });
  if (authenticated) {
    useAuth
      .getState()
      .set(
        keycloak.tokenParsed?.preferred_username || "SSO",
        keycloak.realmAccess?.roles || [],
        "Bearer " + keycloak.token,
      );
    keycloak.onTokenExpired = async () => {
      try {
        await keycloak!.updateToken(30);
        useAuth
          .getState()
          .set(
            useAuth.getState().username,
            useAuth.getState().roles,
            "Bearer " + keycloak!.token,
          );
      } catch {
        useAuth.getState().logout();
      }
    };
  }
}
export async function pdf(id: number) {
  const r = await fetch("/api/reports/receipts/" + id + ".pdf", {
    headers: { Authorization: useAuth.getState().authorization },
  });
  if (!r.ok) throw Error("Không xuất được PDF");
  const u = URL.createObjectURL(await r.blob()),
    a = document.createElement("a");
  a.href = u;
  a.download = "phieu-thu-" + id + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

if (new URLSearchParams(location.search).has("code"))
  loginSSO().catch(() => useAuth.getState().logout());

export async function clinicalPdf(
  kind: "encounters" | "prescriptions",
  id: number,
) {
  const r = await fetch(`/api/reports/${kind}/${id}.pdf`, {
    headers: { Authorization: useAuth.getState().authorization },
  });
  if (!r.ok) throw Error("Không xuất được PDF");
  const url = URL.createObjectURL(await r.blob()),
    a = document.createElement("a");
  a.href = url;
  a.download = kind + "-" + id + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function logoutSSO() {
  if (keycloak?.authenticated)
    void keycloak.logout({ redirectUri: location.origin });
}
