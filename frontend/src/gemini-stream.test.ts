import { afterEach, expect, test, vi } from "vitest";
import { containsSensitiveIdentifier, streamGemini } from "./gemini-stream";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const encoder = new TextEncoder();
function mockStream() {
  let feed!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      feed = c;
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn((_url, options) => {
      options.signal.addEventListener("abort", () => {
        try {
          feed.error(new DOMException("Aborted", "AbortError"));
        } catch {}
      });
      return Promise.resolve(new Response(stream, { status: 200 }));
    }),
  );
  return {
    raw: (value: Uint8Array) => feed.enqueue(value),
    event: (data: unknown) =>
      feed.enqueue(encoder.encode(JSON.stringify(data) + "\n")),
    close: () => feed.close(),
  };
}
test("renders real deltas before completion, including split Vietnamese UTF-8", async () => {
  const stream = mockStream(),
    received: string[] = [];
  const pending = streamGemini(
    { message: "test" },
    "Basic demo",
    (t) => received.push(t),
    new AbortController().signal,
  );
  const bytes = encoder.encode(
    JSON.stringify({ type: "delta", text: "Xin chào người dùng" }) + "\n",
  );
  for (let i = 0; i < bytes.length; i += 3) stream.raw(bytes.slice(i, i + 3));
  await vi.waitFor(() => expect(received.join("")).toBe("Xin chào người dùng"));
  stream.event({ type: "delta", text: "!" });
  stream.event({ type: "done", asOf: "2026-11-07T00:00:00Z" });
  expect((await pending).answer).toBe("Xin chào người dùng!");
});
test("does not treat a truncated stream as a successful answer", async () => {
  const stream = mockStream(),
    received: string[] = [];
  const pending = streamGemini(
    {},
    "",
    (t) => received.push(t),
    new AbortController().signal,
  );
  stream.event({ type: "delta", text: "Một phần" });
  stream.close();
  await expect(pending).rejects.toThrow("trước khi Gemini trả lời xong");
  expect(received).toEqual(["Một phần"]);
});
test("cancel aborts waiting immediately and releases the request", async () => {
  mockStream();
  const abort = new AbortController();
  const pending = streamGemini({}, "", () => {}, abort.signal);
  await Promise.resolve();
  abort.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});
test("no first content has a bounded wait even if status events arrive", async () => {
  vi.useFakeTimers();
  const stream = mockStream();
  const pending = streamGemini({}, "", () => {}, new AbortController().signal);
  const check = expect(pending).rejects.toThrow("20 giây");
  stream.event({ type: "status", text: "connected" });
  await vi.advanceTimersByTimeAsync(20000);
  await check;
  expect(vi.getTimerCount()).toBe(0);
});
test("provider error after partial output preserves content but fails the request", async () => {
  const stream = mockStream(),
    received: string[] = [];
  const pending = streamGemini(
    {},
    "",
    (t) => received.push(t),
    new AbortController().signal,
  );
  stream.event({ type: "delta", text: "Đã nhận" });
  stream.event({ type: "error", message: "Quá tải" });
  await expect(pending).rejects.toThrow("Quá tải");
  expect(received).toEqual(["Đã nhận"]);
});
test("detects sensitive patient identifiers before forwarding to Gemini", () => {
  expect(containsSensitiveIdentifier("CCCD 079090001234 của bệnh nhân")).toBe(true);
  expect(containsSensitiveIdentifier("Thẻ DN4790000000001 còn hạn không?")).toBe(true);
  expect(containsSensitiveIdentifier("Hồ sơ NB00012 đang chờ phòng nào?")).toBe(true);
  expect(containsSensitiveIdentifier("SĐT 0912345678")).toBe(true);
  expect(containsSensitiveIdentifier("Hướng dẫn quy trình tiếp nhận ngoại trú")).toBe(false);
});
