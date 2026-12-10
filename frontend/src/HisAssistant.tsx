import { containsSensitiveIdentifier, streamGemini } from "./gemini-stream";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Drawer,
  Input,
  Modal,
  Spin,
  Segmented,
  App,
  Space,
} from "antd";
import { useQuery } from "@tanstack/react-query";
import {
  MessageOutlined,
  SendOutlined,
  ArrowRightOutlined,
  ClearOutlined,
  CopyOutlined,
  ExpandOutlined,
  CompressOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { api, useAuth } from "./api";

type Reply = {
  answer: string;
  suggestions: string[];
  actions: { label: string; page: string }[];
  asOf: string;
};
type Message = {
  role: "user" | "assistant";
  text: string;
  reply?: Reply;
  source?: string;
  mode?: string;
  failed?: boolean;
  id?: string;
  pending?: boolean;
};
// Keep complete successful pairs only; never forward the private HIS lookup thread.
export function recentHistory(messages: Message[]) {
  const successful = messages.filter((m) => !m.failed);
  const pairs: { role: string; text: string }[][] = [];
  for (let i = 0; i + 1 < successful.length; i++) {
    if (
      successful[i].role === "user" &&
      successful[i + 1].role === "assistant"
    ) {
      pairs.push(
        [successful[i], successful[i + 1]].map(({ role, text }) => ({
          role,
          text,
        })),
      );
      i++;
    }
  }
  let size = 0;
  return pairs
    .slice(-12)
    .reverse()
    .filter((pair) => {
      size += pair[0].text.length + pair[1].text.length;
      return size <= 50000;
    })
    .reverse()
    .flat();
}
export default function HisAssistant({
  patient = false,
  onNavigate,
}: {
  patient?: boolean;
  onNavigate: (page: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [input, setInput] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState("his");
  const [expanded, setExpanded] = useState(false);
  const selectedMode = useRef(false);
  const sending = useRef(false);
  const activeRequest = useRef<AbortController | null>(null);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => () => activeRequest.current?.abort(), []);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    setElapsed(0);
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [busy]);
  const { message: toast, modal } = App.useApp();
  const visibleMessages = messages.filter((m) => m.mode === mode);
  const config = useQuery({
    queryKey: ["assistant-config"],
    queryFn: () => api<{ geminiAvailable: boolean }>("/assistant/config"),
    enabled: open,
    staleTime: 30000,
  });
  useEffect(() => {
    if (config.data && !selectedMode.current) {
      setMode(config.data.geminiAvailable ? "gemini" : "his");
      selectedMode.current = true;
    }
  }, [config.data]);
  const bottom = useRef<HTMLDivElement>(null);
  const suggestions =
    mode === "gemini"
      ? [
          "Hướng dẫn dùng HIS",
          "Giúp tôi lập kế hoạch học tập",
          "Giải thích dễ hiểu hơn",
        ]
      : visibleMessages.at(-1)?.reply?.suggestions ||
        (patient
          ? [
              "Lịch khám sắp tới",
              "Chi phí của tôi",
              "Hàng đợi khám",
              "Hướng dẫn dùng HIS",
            ]
          : ["Công việc của tôi", "Hàng đợi khám", "Hướng dẫn dùng HIS"]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);
  async function send(text: string, allowSensitive = false) {
    if (sending.current || !text.trim()) return;
    if (mode === "gemini" && !allowSensitive && containsSensitiveIdentifier(text)) {
      modal.confirm({
        title: "Cảnh báo thông tin định danh",
        content:
          "Nội dung có thể chứa số CCCD, thẻ BHYT, số điện thoại hoặc mã người bệnh. Chế độ Gemini gửi câu hỏi tới Google và không dùng để tra cứu hồ sơ. Bạn có chắc muốn tiếp tục?",
        okText: "Vẫn gửi tới Gemini",
        cancelText: "Chuyển sang Tra cứu HIS",
        onOk: () => void send(text, true),
        onCancel: () => {
          selectedMode.current = true;
          setMode("his");
        },
      });
      return;
    }
    selectedMode.current = true;
    sending.current = true;
    setBusy(true);
    setError("");
    setInput("");
    const request = new AbortController();
    activeRequest.current = request;
    const replyId = crypto.randomUUID();
    const nextQuestion: Message = { role: "user", text: text.trim(), mode };
    setMessages((v) => [...v, nextQuestion]);
    try {
      const payload = {
        message: text.trim(),
        ...(mode === "gemini"
          ? { history: recentHistory(visibleMessages) }
          : {}),
      };
      const reply =
        mode === "gemini"
          ? await streamGemini(
              payload,
              useAuth.getState().authorization,
              (delta) => {
                setMessages((old) => {
                  if (old.some((m) => m.id === replyId))
                    return old.map((m) =>
                      m.id === replyId ? { ...m, text: m.text + delta } : m,
                    );
                  return [
                    ...old,
                    {
                      id: replyId,
                      role: "assistant",
                      text: delta,
                      source: "Gemini",
                      mode,
                      pending: true,
                    },
                  ];
                });
              },
              request.signal,
            )
          : await api<Reply>("/assistant/chat", "POST", payload);
      setMessages((old) => {
        const result: Message = {
          id: replyId,
          role: "assistant",
          text: reply.answer,
          reply,
          source: mode === "gemini" ? "Gemini" : "HIS · tra cứu",
          mode,
        };
        return old.some((m) => m.id === replyId)
          ? old.map((m) => (m.id === replyId ? result : m))
          : [...old, result];
      });
    } catch (e) {
      setMessages((old) =>
        old.map((m) =>
          m === nextQuestion || m.id === replyId
            ? { ...m, failed: true, pending: false }
            : m,
        ),
      );
      setError(
        (e as Error).name === "AbortError"
          ? "Đã dừng trả lời. Phần nội dung đã nhận được giữ lại."
          : (e as Error).message,
      );
      setInput((value) => value || text);
    } finally {
      setBusy(false);
      sending.current = false;
      activeRequest.current = null;
    }
  }
  return (
    <>
      <Button
        type="primary"
        className="assistant-launcher"
        aria-label="Trợ lý HIS"
        icon={<MessageOutlined />}
        onClick={() => setOpen(true)}
      >
        Trợ lý HIS
      </Button>
      <Drawer
        title={
          <span>
            <MessageOutlined aria-hidden="true" /> Trợ lý HIS
          </span>
        }
        placement="right"
        width={expanded ? "min(980px, 100vw)" : "min(560px, 100vw)"}
        open={open}
        onClose={() => {
          activeRequest.current?.abort();
          setOpen(false);
        }}
        extra={
          <Space>
            <Button
              type="text"
              aria-label={expanded ? "Thu gọn hội thoại" : "Mở rộng hội thoại"}
              icon={expanded ? <CompressOutlined /> : <ExpandOutlined />}
              onClick={() => setExpanded((v) => !v)}
            />
            <Button
              type="text"
              icon={<ClearOutlined />}
              aria-label="Xóa hội thoại"
              disabled={busy}
              onClick={() => {
                setMessages((v) => v.filter((m) => m.mode !== mode));
                setInput("");
                setError("");
              }}
            />
          </Space>
        }
        className="assistant-drawer"
      >
        <div className="assistant-scope">
          {mode === "gemini"
            ? "Gemini · trò chuyện có ngữ cảnh"
            : `Tra cứu HIS · ${patient ? "chỉ hồ sơ của bạn" : "theo quyền tài khoản"}`}
          <small>
            {mode === "gemini"
              ? "Hỏi đáp, giải thích, soạn thảo và hướng dẫn. Có thể hỏi tiếp dựa trên câu trả lời trước."
              : "Lịch khám, chi phí và hàng đợi từ hệ thống."}
          </small>
        </div>
        <div className="assistant-mode">
          <Segmented
            block
            value={mode}
            disabled={busy}
            onChange={(v) => {
              selectedMode.current = true;
              setMode(String(v));
              setError("");
              setInput("");
            }}
            options={[
              { label: "Tra cứu HIS", value: "his" },
              {
                label: "Hỏi Gemini",
                value: "gemini",
                disabled: !config.data?.geminiAvailable,
              },
            ]}
          />
          {config.isError && (
            <Alert
              type="error"
              message="Chưa kiểm tra được kết nối chatbot"
              action={<Button onClick={() => config.refetch()}>Thử lại</Button>}
            />
          )}
          {config.isPending && <small>Đang kiểm tra cấu hình Gemini…</small>}
          {config.data && !config.data.geminiAvailable && (
            <Alert
              type="info"
              showIcon
              style={{ marginTop: 8 }}
              message="Gemini chưa được cấu hình trên máy chủ"
              description="Quản trị cần bật GEMINI_ENABLED=true và GEMINI_API_KEY trong tệp cấu hình backend. Bạn vẫn có thể dùng Tra cứu HIS."
            />
          )}
        </div>
        <div
          className="assistant-messages"
          role="log"
          aria-live="polite"
          aria-label="Hội thoại trợ lý HIS"
        >
          {!visibleMessages.length && (
            <div className="assistant-welcome">
              <span>
                <MessageOutlined />
              </span>
              <h3>Mình có thể giúp gì?</h3>
              <p>
                {mode === "gemini"
                  ? "Cùng trao đổi ý tưởng, giải thích kiến thức hoặc soạn nội dung. Mình nhớ ngữ cảnh các lượt chat gần đây trong phiên này."
                  : patient
                    ? "Xem lịch hẹn, chi phí hoặc trạng thái khám của bạn ngay tại đây."
                    : "Tìm hướng dẫn công việc và xem tình hình hàng đợi ngay tại đây."}
              </p>
            </div>
          )}
          {visibleMessages.map((m, i) => (
            <div
              key={m.id || i}
              className={`assistant-message ${m.role}`}
              data-pending={!!m.pending}
            >
              <small>
                {m.role === "user" ? "Bạn" : m.source || "Trợ lý HIS"}
              </small>
              {m.role === "assistant" ? (
                <div className="assistant-markdown">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    skipHtml
                    components={{
                      img: () => null,
                      a: ({ children, href }) => (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {m.text}
                  </ReactMarkdown>
                </div>
              ) : (
                <p>{m.text}</p>
              )}
              {m.failed && (
                <small>
                  {m.role === "assistant"
                    ? "Nội dung chưa hoàn tất · chưa đưa vào ngữ cảnh tiếp theo"
                    : "Yêu cầu chưa hoàn tất"}
                </small>
              )}
              {m.role === "assistant" && (
                <Button
                  size="small"
                  type="text"
                  className="assistant-copy"
                  icon={<CopyOutlined />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(m.text);
                      toast.success("Đã sao chép câu trả lời");
                    } catch {
                      toast.info(
                        "Bạn có thể chọn và sao chép nội dung trực tiếp.",
                      );
                    }
                  }}
                >
                  Sao chép
                </Button>
              )}
              {m.reply && (
                <>
                  <div className="assistant-links">
                    {m.reply.actions.map((a) => (
                      <Button
                        key={a.page}
                        size="small"
                        onClick={() => {
                          onNavigate(a.page);
                          setOpen(false);
                        }}
                      >
                        {a.label}
                        <ArrowRightOutlined />
                      </Button>
                    ))}
                  </div>
                  <time>
                    {new Date(m.reply.asOf).toLocaleTimeString("vi-VN")} ·{" "}
                    {m.source?.startsWith("Gemini")
                      ? "nội dung AI, cần đối chiếu"
                      : "dữ liệu lúc tra cứu"}
                  </time>
                </>
              )}
            </div>
          ))}
          {busy && (
            <div className="assistant-thinking">
              <Spin size="small" />{" "}
              {mode === "gemini"
                ? visibleMessages.some((m) => m.pending)
                  ? "Đang nhận câu trả lời…"
                  : elapsed >= 8
                    ? "Đang chờ Google phản hồi…"
                    : "Gemini đang chuẩn bị câu trả lời…"
                : "Đang tra cứu HIS…"}
              {elapsed > 0 && <small> {elapsed}s</small>}
              {mode === "gemini" && (
                <Button
                  size="small"
                  icon={<StopOutlined />}
                  onClick={() => activeRequest.current?.abort()}
                >
                  Dừng trả lời
                </Button>
              )}
            </div>
          )}
          {error && (
            <Alert
              type="error"
              showIcon
              message={error}
              description="Nội dung câu hỏi được giữ lại bên dưới để bạn gửi lại."
            />
          )}
          <div ref={bottom} />
        </div>
        <div className="assistant-suggestions">
          {suggestions.map((s) => (
            <button key={s} disabled={busy} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
        <form
          className="assistant-compose"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <Input.TextArea
            aria-label="Câu hỏi cho trợ lý HIS"
            placeholder={
              mode === "gemini"
                ? "Hỏi Gemini bất cứ điều gì… (Shift+Enter để xuống dòng)"
                : "Nhập câu hỏi về HIS…"
            }
            value={input}
            maxLength={mode === "gemini" ? 4000 : 500}
            autoSize={{ minRows: 2, maxRows: 4 }}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void send(input);
              }
            }}
          />
          <Button
            type="primary"
            htmlType="submit"
            icon={<SendOutlined />}
            aria-label="Gửi câu hỏi"
            disabled={busy || !input.trim()}
          />
        </form>
        <p className="assistant-privacy">
          {mode === "gemini"
            ? "Câu hỏi và các lượt trò chuyện gần đây trong chế độ Gemini được gửi tới Google. Không nhập thông tin định danh người bệnh. Không tự gửi hồ sơ HIS."
            : "Hội thoại chỉ nằm trong phiên này. Tra cứu HIS không gửi tới AI bên ngoài."}
        </p>
      </Drawer>
    </>
  );
}
