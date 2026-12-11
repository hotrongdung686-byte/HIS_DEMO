package vn.his.assistant;

import static vn.his.shared.Workflow.check;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.*;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.core.env.Environment;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

/** Optional general HIS guidance. Never reads a patient repository or executes model tools. */
@RestController
@RequestMapping("/api/assistant")
public class GeminiGuideController {

  private final Environment env;
  private final ObjectMapper json;
  private final Map<String, Long> lastRequest = new ConcurrentHashMap<>();
  private final Semaphore concurrent = new Semaphore(3);
  private final HttpClient http = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(5))
    .followRedirects(HttpClient.Redirect.NEVER)
    .build();
  private final ScheduledExecutorService deadlines =
    Executors.newScheduledThreadPool(2, r -> {
      var t = new Thread(r, "gemini-deadline");
      t.setDaemon(true);
      return t;
    });

  @PreDestroy
  void shutdown() {
    deadlines.shutdownNow();
    http.shutdownNow();
  }

  public GeminiGuideController(Environment env, ObjectMapper json) {
    this.env = env;
    this.json = json;
  }

  private boolean ready() {
    return (
      Boolean.parseBoolean(env.getProperty("GEMINI_ENABLED", "true")) &&
      !env.getProperty("GEMINI_API_KEY", "").isBlank()
    );
  }

  private String role() {
    var a = SecurityContextHolder.getContext().getAuthentication();
    return List.of(
      "PATIENT",
      "ADMIN",
      "RECEPTION",
      "DOCTOR",
      "NURSE",
      "CASHIER",
      "PHARMACIST",
      "TECHNICIAN"
    )
      .stream()
      .filter(r ->
        a
          .getAuthorities()
          .stream()
          .anyMatch(g -> g.getAuthority().equals("ROLE_" + r))
      )
      .findFirst()
      .orElseThrow(() ->
        new AccessDeniedException("Không có vai trò HIS phù hợp")
      );
  }

  @GetMapping("/config")
  public Map<String, Object> config() {
    role();
    String model = env.getProperty("GEMINI_MODEL", "gemini-3.1-flash-lite");
    return Map.of(
      "geminiAvailable",
      ready(),
      "model",
      ready() ? model : "",
      "scope",
      "Trò chuyện Gemini có ngữ cảnh; không tự truy cập hồ sơ người bệnh"
    );
  }

  private static String manual(String role) {
    return switch (role) {
      case "PATIENT" -> "Cổng người bệnh: Sức khỏe của tôi, Lịch hẹn của tôi (Đặt lịch khám, chọn phòng, thời gian tương lai, lý do, xác nhận; hủy lịch chưa tiếp nhận), Kết quả & lịch sử khám, Đơn thuốc của tôi, Chi phí & chứng từ, Thông tin cá nhân. Chỉ tra cứu hồ sơ liên kết tài khoản. Thông tin sai liên hệ tiếp đón. Chọn Tra cứu HIS để biết lịch, hàng đợi hoặc chi phí thực.";
      case "RECEPTION" -> "Tiếp nhận & hàng đợi: tìm hồ sơ trước khi tạo mới, xác nhận thông tin, đối tượng, chọn phòng, đăng ký tiếp đón. Lịch hẹn: tiếp nhận lịch đã đặt. Tiếp nhận bệnh án và Lưu trữ bệnh án thuộc vai trò tiếp đón.";
      case "DOCTOR" -> "Khám & bệnh án: chọn người bệnh trong hàng đợi, Mở bệnh án; các thẻ Khám, Dịch vụ & kết quả, Đơn thuốc, Nội trú. Có Đi buồng & y lệnh, Hẹn khám & chuyển tuyến, Tổng kết & ra viện. Nội dung chuyên môn do bác sĩ quyết định, chatbot chỉ chỉ dẫn thao tác.";
      case "NURSE" -> "Nhận bệnh & xếp giường; Chăm sóc người bệnh; Thực hiện thuốc theo y lệnh; phiếu hỗ trợ và Duyệt & cấp suất ăn. Không kê thuốc qua chatbot.";
      case "CASHIER" -> "Thu dịch vụ: chọn người bệnh, mở Viện phí, kiểm tra dịch vụ, miễn giảm, tài trợ, tạm ứng. Chọn Tiền mặt/MoMo/VNPay. Tiền mặt: tiền khách đưa, tiền trả lại, xác nhận lập phiếu. MoMo/VNPay là sandbox: tạo yêu cầu, mở cổng, kiểm tra kết quả. Chỉ phiếu thu sau xác minh máy chủ; quay về từ cổng chưa có nghĩa đã thanh toán. Giao dịch đang chờ khóa thu trùng. Quản lý tạm ứng, Yêu cầu hoàn tiền, Đối chiếu thu chi là các mục riêng. Chưa hỗ trợ hoàn tiền tự động qua cổng.";
      case "PHARMACIST" -> "Dược & cấp phát: kiểm tra và cấp đơn thuốc. Kho & lĩnh bù: duyệt lĩnh, theo dõi tồn. Nhận trả thuốc theo phiếu. Không tự thay thế đơn qua chatbot.";
      case "TECHNICIAN" -> "Tiếp nhận & lấy mẫu; Cận lâm sàng: thực hiện chỉ định, nhập và trả kết quả; Kết quả đã trả. Lĩnh & cấp máu và Nhận trả máu là mô phỏng.";
      default -> "Tổng quan/Báo cáo: Grafana làm mới mỗi 10 giây, hàng đợi, giường, CLS, thu thêm trên phiếu thanh toán. Độ trễ dữ liệu và trạng thái thu thập cho biết tính cập nhật. Có Trạng thái hệ thống, Vai trò & quyền, Danh mục dịch vụ, Nhật ký & tích hợp. 8 vai trò: người bệnh, tiếp đón (gộp KHTH), bác sĩ (ngoại/nội trú), điều dưỡng (gộp dinh dưỡng), kỹ thuật viên (gộp ngân hàng máu mô phỏng), thu ngân, dược, quản trị.";
    };
  }

  public record Turn(
    @NotBlank @Pattern(regexp = "user|assistant") String role,
    @NotBlank @Size(max = 20000) String text
  ) {}

  public record ChatInput(
    @NotBlank @Size(max = 4000) String message,
    @Size(max = 24) List<@NotNull @Valid Turn> history
  ) {}

  public static List<Map<String, Object>> conversationContents(
    ChatInput input
  ) {
    var contents = new ArrayList<Map<String, Object>>();
    var history = input.history() == null ? List.<Turn>of() : input.history();
    int total = input.message().length();
    check(
      history.size() % 2 == 0,
      "Lịch sử hội thoại phải gồm các lượt hỏi và trả lời hoàn chỉnh."
    );
    for (int i = 0; i < history.size(); i++) {
      var turn = history.get(i);
      check(
        (i % 2 == 0 ? "user" : "assistant").equals(turn.role()),
        "Thứ tự hội thoại không hợp lệ."
      );
      total += turn.text().length();
      check(total <= 60000, "Hội thoại quá dài. Hãy tạo cuộc trò chuyện mới.");
      contents.add(
        Map.of(
          "role",
          turn.role().equals("assistant") ? "model" : "user",
          "parts",
          List.of(Map.of("text", turn.text()))
        )
      );
    }
    contents.add(
      Map.of("role", "user", "parts", List.of(Map.of("text", input.message())))
    );
    return contents;
  }

  private Map<String, Object> body(ChatInput input, String role, String model) {
    String system =
      "Bạn là trợ lý Gemini trong HIS One, giao tiếp tự nhiên bằng tiếng Việt hoặc ngôn ngữ người dùng. Có thể giải thích kiến thức, hỗ trợ viết, lập kế hoạch, học tập, lập trình và hướng dẫn sử dụng HIS. Dựa vào hội thoại để trả lời câu hỏi tiếp nối; trình bày Markdown rõ ràng, đủ chi tiết theo yêu cầu. Không giả vờ có công cụ tìm kiếm web, đọc tệp, tài khoản Gemini cá nhân hay dữ liệu thời gian thực. Với kiến thức y khoa, cung cấp thông tin giáo dục phù hợp, nêu giới hạn khi cần; không chẩn đoán chắc chắn hoặc kê phác đồ cá nhân thay bác sĩ. Không tự truy cập hoặc thay đổi hồ sơ; nếu hỏi số tiền/lịch/trạng thái riêng trong HIS, hướng dẫn chọn Tra cứu HIS. Không khẳng định đã xác minh BHYT hoặc nhận thanh toán. Không yêu cầu mật khẩu, khóa API. Tài liệu dưới đây chỉ mô tả HIS, không giới hạn chủ đề trò chuyện khác. BHYT chưa kết nối tài khoản BHXH. Vai trò hiện tại: " +
      role +
      ". Tài liệu HIS: " +
      manual(role);

    var generation = new HashMap<String, Object>();
    generation.put("maxOutputTokens", 4096);
    if (model.equals("gemini-3.1-flash-lite")) generation.put(
      "thinkingConfig",
      Map.of("thinkingLevel", "minimal")
    );
    return Map.of(
      "systemInstruction",
      Map.of("parts", List.of(Map.of("text", system))),
      "contents",
      conversationContents(input),
      "generationConfig",
      generation
    );
  }

  private String authorizeRequest() {
    String role = role();
    check(
      ready(),
      "Gemini chưa được kích hoạt. Bạn vẫn có thể dùng Tra cứu HIS."
    );
    String actor = SecurityContextHolder.getContext()
      .getAuthentication()
      .getName();
    long now = System.currentTimeMillis();
    synchronized (lastRequest) {
      lastRequest.entrySet().removeIf(e -> e.getValue() < now - 60000);
      check(lastRequest.size() < 1000, "Trợ lý đang bận. Thử lại sau.");
      check(
        now - lastRequest.getOrDefault(actor, 0L) > 1000,
        "Vui lòng chờ một giây trước câu hỏi tiếp theo."
      );
      lastRequest.put(actor, now);
    }
    return role;
  }

  @PostMapping(value = "/guide/stream", produces = "application/x-ndjson")
  public void stream(
    @Valid @RequestBody ChatInput input,
    HttpServletResponse output
  ) throws IOException {
    String role = authorizeRequest();
    String model = env.getProperty("GEMINI_MODEL", "gemini-3.1-flash-lite");
    check(
      model.matches("gemini-[a-zA-Z0-9._-]{1,80}"),
      "Cấu hình model Gemini không hợp lệ"
    );
    String payload = json.writeValueAsString(body(input, role, model));
    check(
      concurrent.tryAcquire(),
      "Trợ lý đang bận. Bạn có thể dùng Tra cứu HIS ngay."
    );
    try {
      output.setContentType("application/x-ndjson");
      output.setCharacterEncoding("UTF-8");
      output.setHeader("Cache-Control", "no-store");
      output.setHeader("X-Accel-Buffering", "no");
      var writer = output.getWriter();
      GeminiStreamRelay.Sink sink = event -> {
        writer.write(json.writeValueAsString(event));
        writer.write("\n");
        writer.flush();
        if (writer.checkError()) throw new IOException("Client disconnected");
      };
      sink.send(Map.of("type", "status", "text", "Đang kết nối Gemini"));
      var request = HttpRequest.newBuilder(
        URI.create(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":streamGenerateContent?alt=sse"
        )
      )
        .timeout(Duration.ofSeconds(12))
        .header("x-goog-api-key", env.getProperty("GEMINI_API_KEY", "").trim())
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString(payload))
        .build();
      var future = http.sendAsync(
        request,
        HttpResponse.BodyHandlers.ofInputStream()
      );
      try {
        var response = future.get(12, TimeUnit.SECONDS);
        try (var inputStream = response.body()) {
          if (response.statusCode() != 200) {
            sink.send(
              Map.of(
                "type",
                "error",
                "message",
                providerError(response.statusCode())
              )
            );
            return;
          }
          var expired = new AtomicBoolean(false);
          var deadline = deadlines.schedule(
            () -> {
              expired.set(true);
              try {
                inputStream.close();
              } catch (IOException ignored) {}
            },
            28,
            TimeUnit.SECONDS
          );
          try {
            GeminiStreamRelay.relay(
              new BufferedReader(
                new InputStreamReader(inputStream, StandardCharsets.UTF_8)
              ),
              json,
              sink
            );
          } catch (IOException ex) {
            sink.send(
              Map.of(
                "type",
                "error",
                "message",
                expired.get()
                  ? "Gemini phản hồi quá lâu. Phần đã nhận được giữ lại; bạn có thể thử lại."
                  : "Kết nối Gemini bị gián đoạn hoặc câu trả lời chưa hoàn tất. Bạn có thể thử lại."
              )
            );
          } finally {
            deadline.cancel(false);
          }
        }
      } catch (TimeoutException ex) {
        future.cancel(true);
        sink.send(
          Map.of(
            "type",
            "error",
            "message",
            "Google chưa phản hồi sau 12 giây. Bạn có thể thử lại hoặc chuyển sang Tra cứu HIS."
          )
        );
      } catch (InterruptedException ex) {
        future.cancel(true);
        Thread.currentThread().interrupt();
      } catch (ExecutionException ex) {
        future.cancel(true);
        sink.send(
          Map.of(
            "type",
            "error",
            "message",
            "Chưa kết nối được Gemini. Vui lòng thử lại."
          )
        );
      } finally {
        if (!future.isDone()) future.cancel(true);
      }
    } finally {
      concurrent.release();
    }
  }

  @PostMapping("/guide")
  public AssistantController.Reply guide(@Valid @RequestBody ChatInput input) {
    String role = authorizeRequest();
    String model = env.getProperty("GEMINI_MODEL", "gemini-3.1-flash-lite");
    check(
      model.matches("gemini-[a-zA-Z0-9._-]{1,80}"),
      "Cấu hình model Gemini không hợp lệ"
    );
    check(
      concurrent.tryAcquire(),
      "Trợ lý đang bận. Bạn có thể dùng Tra cứu HIS ngay."
    );
    try {
      var body = body(input, role, model);
      var request = HttpRequest.newBuilder(
        URI.create(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            model +
            ":generateContent"
        )
      )
        .timeout(Duration.ofSeconds(38))
        .header("x-goog-api-key", env.getProperty("GEMINI_API_KEY", "").trim())
        .header("Content-Type", "application/json")
        .POST(
          HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))
        )
        .build();
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      check(response.statusCode() == 200, providerError(response.statusCode()));
      var candidate = json.readTree(response.body()).path("candidates").path(0);
      check(
        List.of("STOP", "MAX_TOKENS").contains(
          candidate.path("finishReason").asText()
        ),
        "Gemini chưa hoàn thành câu trả lời. Hãy rút gọn câu hỏi hoặc dùng Tra cứu HIS."
      );
      var answer = new StringBuilder();
      for (var part : candidate.path("content").path("parts"))
        if (!part.path("thought").asBoolean(false)) answer.append(
          part.path("text").asText("")
        );
      check(
        !answer.isEmpty() && answer.length() <= 20000,
        "Chưa nhận được nội dung phù hợp từ Gemini."
      );
      if (
        "MAX_TOKENS".equals(candidate.path("finishReason").asText())
      ) answer.append(
        "\n\n_Câu trả lời đã đạt giới hạn độ dài. Bạn có thể nhắn “Tiếp tục”._"
      );
      return new AssistantController.Reply(
        answer.toString(),
        List.of("Giải thích thêm", "Cho ví dụ", "Tóm tắt lại"),
        List.of(),
        Instant.now()
      );
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw new IllegalArgumentException(
        "Kết nối Gemini bị gián đoạn. Hãy dùng Tra cứu HIS."
      );
    } catch (java.io.IOException ex) {
      throw new IllegalArgumentException(
        "Chưa kết nối được Gemini. Hãy dùng Tra cứu HIS."
      );
    } finally {
      concurrent.release();
    }
  }

  public static String providerError(int status) {
    return switch (status) {
      case 429 -> "Gemini đã đạt hạn mức của dự án API. Hãy dùng Tra cứu HIS hoặc thử lại sau.";
      case 503 -> "Model Gemini đang quá tải. Hãy thử lại sau hoặc nhờ quản trị đổi model.";
      case
        401,
        403 -> "Khóa Gemini chưa được Google cấp quyền sử dụng. Quản trị cần kiểm tra API key và quyền dự án.";
      case 404 -> "Model Gemini chưa khả dụng với dự án này. Quản trị cần chọn model được hỗ trợ.";
      default -> "Google chưa xử lý được yêu cầu Gemini (HTTP " +
        status +
        "). Hãy dùng Tra cứu HIS hoặc thử lại sau.";
    };
  }
}
