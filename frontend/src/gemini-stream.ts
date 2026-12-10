export function containsSensitiveIdentifier(text: string): boolean {
  const value = text.trim();
  if (!value) return false;
  return (
    /\b\d{12}\b/.test(value) ||
    /\b[A-Z]{2}[1-5]\d{12}\b/i.test(value) ||
    /\bNB0*\d{1,6}\b/i.test(value) ||
    /\b0\d{9,10}\b/.test(value)
  );
}

export type StreamReply = {
  answer: string;
  asOf: string;
  suggestions: string[];
  actions: { label: string; page: string }[];
};

/** Read real server chunks; a missing done event is never treated as success. */
export async function streamGemini(
  body: unknown,
  authorization: string,
  onDelta: (text: string) => void,
  signal: AbortSignal,
): Promise<StreamReply> {
  const controller = new AbortController();
  let timeoutMessage = "",
    answer = "",
    done = false,
    asOf = "";
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) controller.abort();
  const expire = (message: string) => {
    timeoutMessage = message;
    controller.abort();
  };
  const totalTimer = setTimeout(
    () =>
      expire(
        "Gemini phản hồi quá lâu. Phần đã nhận được giữ lại để bạn xem hoặc gửi tiếp câu hỏi.",
      ),
    45000,
  );
  let idleTimer = setTimeout(
    () =>
      expire(
        "Chưa nhận được câu trả lời từ Google sau 20 giây. Vui lòng thử lại.",
      ),
    20000,
  );
  function event(line: string) {
    if (!line.trim()) return;
    const item = JSON.parse(line);
    if (item.type === "error")
      throw Error(String(item.message || "Kết nối Gemini bị gián đoạn."));
    if (item.type === "delta" && typeof item.text === "string") {
      answer += item.text;
      if (answer.length > 21000)
        throw Error("Câu trả lời vượt giới hạn độ dài.");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(
        () =>
          expire(
            "Gemini đã ngừng gửi nội dung. Phần câu trả lời đã nhận được giữ lại.",
          ),
        15000,
      );
      onDelta(item.text);
    }
    if (item.type === "done") {
      done = true;
      asOf = item.asOf;
    }
  }
  try {
    const response = await fetch("/api/assistant/guide/stream", {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      let message =
        response.status === 401
          ? "Phiên đăng nhập đã hết hạn."
          : "Không thể kết nối trợ lý Gemini.";
      try {
        const error = await response.json();
        message = error.message || message;
      } catch {}
      throw Error(message);
    }
    if (!response.body)
      throw Error("Trình duyệt chưa nhận được luồng trả lời Gemini.");
    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    while (!done) {
      const chunk = await reader.read();
      if (controller.signal.aborted)
        throw new DOMException("Aborted", "AbortError");
      pending += decoder.decode(chunk.value, { stream: !chunk.done });
      if (pending.length > 250000)
        throw Error("Dữ liệu phản hồi không hợp lệ.");
      let split: number;
      while ((split = pending.indexOf("\n")) >= 0 && !done) {
        event(pending.slice(0, split));
        pending = pending.slice(split + 1);
      }
      if (chunk.done) {
        if (pending.trim() && !done) event(pending);
        break;
      }
    }
    if (!done || !answer.trim())
      throw Error(
        "Kết nối kết thúc trước khi Gemini trả lời xong. Bạn có thể thử lại.",
      );
    return {
      answer,
      asOf,
      suggestions: ["Giải thích thêm", "Cho ví dụ", "Tóm tắt lại"],
      actions: [],
    };
  } catch (error) {
    if (signal.aborted)
      throw new DOMException("Đã dừng trả lời.", "AbortError");
    if (timeoutMessage) throw Error(timeoutMessage);
    throw error;
  } finally {
    clearTimeout(totalTimer);
    clearTimeout(idleTimer);
    signal.removeEventListener("abort", abort);
    controller.abort();
    if (reader) {
      try {
        await reader.cancel();
      } catch {}
      reader.releaseLock();
    }
  }
}
