import { afterEach, expect, test, vi } from "vitest";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
test("an unresponsive payment request stops loading after the deadline", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    ),
  );
  const { api } = await import("./api");
  const result = expect(
    api("/payments/test/refresh", "POST", {}),
  ).rejects.toThrow("Kiểm tra trạng thái trước khi thử lại");
  await vi.advanceTimersByTimeAsync(45000);
  await result;
  expect(vi.getTimerCount()).toBe(0);
});
test("surfaces clear Vietnamese errors for backend outage and 401 responses", async () => {
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response("", { status: 500 }))),
  );
  const { api } = await import("./api");
  await expect(api("/me")).rejects.toThrow("Chưa kết nối được máy chủ backend");

  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ status: 401, error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    ),
  );
  await expect(api("/me")).rejects.toThrow("Sai tài khoản hoặc phiên đã hết hạn");
});

test("retries idempotent GET /me transparently on transient cold-start 504", async () => {
  vi.stubGlobal("location", { search: "" });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response("", { status: 504 }))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ username: "admin", roles: ["ROLE_ADMIN"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  vi.stubGlobal("fetch", fetchMock);
  const { api } = await import("./api");
  const me = await api<{ username: string; roles: string[] }>(
    "/me",
    "GET",
    undefined,
    { timeoutMs: 5000, retries: 2, retryDelayMs: 10 },
  );
  expect(me.username).toBe("admin");
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
