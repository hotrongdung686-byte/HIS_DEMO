package vn.his.assistant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.text.Normalizer;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.portal.PortalAccountRepository;
import vn.his.shared.Store;

/** Read-only, deterministic lookup. No chat or patient data is sent to an AI provider. */
@RestController
@RequestMapping("/api/assistant")
@Transactional(readOnly = true)
public class AssistantController {

  private final Store store;
  private final PortalAccountRepository accounts;

  public AssistantController(Store store, PortalAccountRepository accounts) {
    this.store = store;
    this.accounts = accounts;
  }

  public record Question(@NotBlank @Size(max = 500) String message) {}

  public record Action(String label, String page) {}

  public record Reply(
    String answer,
    List<String> suggestions,
    List<Action> actions,
    Instant asOf
  ) {}

  private static String normalize(String s) {
    return Normalizer.normalize(s, Normalizer.Form.NFD)
      .replaceAll("\\p{M}", "")
      .replace('đ', 'd')
      .replace('Đ', 'D')
      .toLowerCase(Locale.ROOT);
  }

  private static boolean has(String s, String... terms) {
    return Arrays.stream(terms).anyMatch(s::contains);
  }

  private static String money(long value) {
    return String.format(Locale.forLanguageTag("vi-VN"), "%,d đ", value);
  }

  private Reply reply(
    String answer,
    List<String> suggestions,
    Action... actions
  ) {
    return new Reply(answer, suggestions, List.of(actions), Instant.now());
  }

  private static final List<String> PROMPTS = List.of(
    "Lịch khám sắp tới",
    "Chi phí của tôi",
    "Hàng đợi khám",
    "Hướng dẫn dùng HIS"
  );

  @PostMapping("/chat")
  public Reply chat(@Valid @RequestBody Question question) {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    var roles = auth
      .getAuthorities()
      .stream()
      .map(a -> a.getAuthority().replace("ROLE_", ""))
      .toList();
    String q = normalize(question.message());
    if (
      has(
        q,
        "chan doan",
        "uong thuoc",
        "lieu thuoc",
        "dieu tri benh",
        "trieu chung"
      )
    ) return reply(
      "Mình hỗ trợ tra cứu và thao tác trong HIS. Việc chẩn đoán, kê đơn hoặc thay đổi điều trị cần bác sĩ phụ trách xem hồ sơ và thăm khám.",
      PROMPTS
    );
    if (roles.contains("PATIENT")) {
      String username =
        auth.getPrincipal() instanceof Jwt jwt
          ? jwt.getClaimAsString("preferred_username")
          : auth.getName();
      Long patientId = accounts
        .findById(username)
        .orElseThrow(() ->
          new AccessDeniedException("Chưa liên kết hồ sơ người bệnh")
        )
        .patientId;
      // Identity comes only from the authenticated account, never from the question or a client-supplied ID.
      var visits = store.encounters.findByPatientIdOrderByIdDesc(patientId);
      var ids = visits
        .stream()
        .map(e -> e.id)
        .toList();
      if (
        has(
          q,
          "chi phi",
          "thanh toan",
          "vien phi",
          "bao nhieu",
          "tien",
          "momo",
          "vnpay"
        )
      ) {
        var orders = ids.isEmpty()
          ? List.<vn.his.shared.model.ClinicalOrder>of()
          : store.clinicalOrders
              .findByEncounterIdIn(ids)
              .stream()
              .filter(o -> o.receiptId == null && !"CANCELLED".equals(o.status))
              .toList();
        long due = orders
          .stream()
          .mapToLong(o -> Math.max(0, o.price - o.insuranceAmount))
          .sum();
        long deposits = visits
          .stream()
          .mapToLong(e -> e.depositBalance)
          .sum();
        long collected = ids.isEmpty()
          ? 0L
          : store.receipts
              .findByEncounterIdIn(ids)
              .stream()
              .filter(r -> "PAYMENT".equals(r.type))
              .mapToLong(r -> r.amount)
              .sum();
        return reply(
          "Chi phí thuộc hồ sơ của bạn:\n• " +
            orders.size() +
            " dịch vụ chưa quyết toán: " +
            money(due) +
            " (trước miễn giảm và đối trừ tạm ứng).\n• Tạm ứng còn dư: " +
            money(deposits) +
            ".\n• Tổng tiền thu thêm trên các phiếu thanh toán: " +
            money(collected) +
            ".\nThu ngân sẽ chốt số tiền theo từng đợt khám. Giao dịch MoMo/VNPay đang chờ xác nhận chưa được tính là đã thu. BHYT trong bản thực hành chưa được xác minh với BHXH.",
          PROMPTS,
          new Action("Xem chứng từ của tôi", "bills")
        );
      }
      if (has(q, "hang doi", "cho kham", "goi so", "luot kham", "so thu tu")) {
        var active = visits
          .stream()
          .filter(e -> !e.closed)
          .sorted(Comparator.comparing(e -> e.id))
          .toList();
        if (active.isEmpty()) return reply(
          "Bạn chưa có đợt khám đang mở trong HIS. Khi được tiếp đón, trạng thái phòng khám sẽ hiển thị tại đây.",
          PROMPTS,
          new Action("Về trang người bệnh", "home")
        );
        var lines = active
          .stream()
          .limit(5)
          .map(
            e ->
              "• Đợt #" +
              e.id +
              " · " +
              Objects.toString(e.room, "Chưa phân phòng") +
              " · " +
              status(e.status)
          )
          .toList();
        return reply(
          "Trạng thái các đợt khám của bạn:\n" +
            String.join("\n", lines) +
            "\nThứ tự gọi có thể thay đổi theo ưu tiên tiếp nhận. Vui lòng theo dõi màn hình gọi số hoặc hỏi quầy tiếp đón.",
          PROMPTS,
          new Action("Xem lịch sử khám", "results")
        );
      }
      if (has(q, "lich", "dat kham", "hen kham")) {
        var appointments = store.appointments
          .findByPatientIdAndStatus(patientId, "BOOKED")
          .stream()
          .filter(a ->
            OffsetDateTime.parse(a.appointmentAt)
              .toInstant()
              .isAfter(Instant.now())
          )
          .sorted(
            Comparator.comparing(a ->
              OffsetDateTime.parse(a.appointmentAt).toInstant()
            )
          )
          .toList();
        String text = appointments.isEmpty()
          ? "Bạn chưa có lịch hẹn sắp tới."
          : "Bạn có " +
            appointments.size() +
            " lịch hẹn sắp tới:\n" +
            String.join(
              "\n",
              appointments
                .stream()
                .limit(5)
                .map(
                  a ->
                    "• " +
                    DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy")
                      .withZone(ZoneId.of("Asia/Ho_Chi_Minh"))
                      .format(
                        OffsetDateTime.parse(a.appointmentAt).toInstant()
                      ) +
                    " · " +
                    a.room
                )
                .toList()
            );
        return reply(
          text +
            "\nVào Lịch hẹn của tôi để đặt lịch hoặc hủy lịch chưa được tiếp nhận.",
          PROMPTS,
          new Action("Mở lịch hẹn", "appointments")
        );
      }
      if (has(q, "ket qua", "xet nghiem", "ho so")) return reply(
        "Bạn có thể xem kết quả đã trả tại Kết quả & lịch sử khám. Màn hình chỉ hiển thị hồ sơ liên kết với tài khoản đang đăng nhập. Liên hệ bác sĩ để được giải thích kết quả.",
        PROMPTS,
        new Action("Mở kết quả của tôi", "results")
      );
      if (has(q, "bhyt", "bao hiem")) return reply(
        "HIS hiện chưa có tài khoản kết nối BHXH, vì vậy chưa thể xác nhận hiệu lực thẻ BHYT trực tuyến. Mang thẻ BHYT hoặc thông tin định danh đến quầy tiếp đón để được kiểm tra theo quy trình của cơ sở.",
        PROMPTS,
        new Action("Xem thông tin cá nhân", "profile")
      );
      return reply(
        "Mình là trợ lý tra cứu HIS. Bạn có thể hỏi lịch khám sắp tới, chi phí chưa quyết toán hoặc trạng thái hàng đợi của mình. Dùng các mục Lịch hẹn, Kết quả, Đơn thuốc và Chi phí trên trang người bệnh. Mỗi câu hỏi được tra cứu lại từ dữ liệu hiện tại.",
        PROMPTS,
        new Action("Lịch hẹn của tôi", "appointments"),
        new Action("Chi phí & chứng từ", "bills")
      );
    }
    var staff = List.of(
      "ADMIN",
      "RECEPTION",
      "DOCTOR",
      "NURSE",
      "CASHIER",
      "PHARMACIST",
      "TECHNICIAN"
    );
    String role = staff
      .stream()
      .filter(roles::contains)
      .findFirst()
      .orElseThrow(() ->
        new AccessDeniedException("Không có vai trò HIS phù hợp")
      );
    String page = switch (role) {
      case "ADMIN" -> "overview";
      case "RECEPTION" -> "reception";
      case "DOCTOR" -> "clinical";
      case "NURSE" -> "inpatient";
      case "CASHIER" -> "cashier";
      case "PHARMACIST" -> "pharmacy";
      default -> "ancillary";
    };
    var prompts = List.of(
      "Công việc của tôi",
      "Hàng đợi khám",
      "Hướng dẫn dùng HIS"
    );
    if (has(q, "hang doi", "cho kham", "goi so")) {
      long waiting = store.encounters.countByClosedFalseAndStatus("WAITING");
      return reply(
        "Toàn viện hiện có " +
          waiting +
          " đợt đang chờ khám. Danh sách có thể thay đổi khi tiếp đón hoặc bác sĩ gọi người bệnh. Mở không gian công việc để xem danh sách được phân quyền.",
        prompts,
        new Action("Mở công việc của tôi", page)
      );
    }
    if (
      has(q, "grafana", "bao cao", "bieu do", "dashboard") &&
      Set.of("ADMIN", "CASHIER").contains(role)
    ) return reply(
      "Biểu đồ Grafana tại Tổng quan và Báo cáo tự làm mới mỗi 10 giây, gồm hàng đợi, giường, chỉ định và thu viện phí. Chỉ số Độ trễ dữ liệu cho biết dữ liệu có còn cập nhật hay không. Mục thu tiền là tiền thu thêm trên phiếu thanh toán, chưa trừ hoàn tiền.",
      prompts,
      new Action("Mở báo cáo trực tiếp", "reports")
    );
    if (has(q, "bhyt", "bao hiem")) return reply(
      "Chưa cấu hình tài khoản BHXH nên HIS chưa thể xác minh thẻ thật. Tại tiếp đón, dùng liên kết cổng tra cứu chính thức và ghi nhận kết quả kiểm tra theo quy trình của cơ sở. Không coi mức hưởng mô phỏng là xác nhận BHXH.",
      prompts,
      new Action("Hướng dẫn nghiệp vụ", "guide")
    );
    String guide = switch (role) {
      case "RECEPTION" -> "Tìm hồ sơ bằng mã, họ tên hoặc số điện thoại trước khi tạo mới; kiểm tra thông tin, đối tượng và phòng khám rồi Đăng ký tiếp đón. Lịch hẹn cho phép tiếp nhận người bệnh đã đặt trước. Tiếp nhận bệnh án và Lưu trữ bệnh án nằm trong cùng không gian.";
      case "DOCTOR" -> "Chọn người bệnh trong hàng đợi, Mở bệnh án để ghi khám, chỉ định dịch vụ và kê đơn. Kiểm tra danh tính, dị ứng và kết quả trước khi kết luận. Đi buồng & y lệnh và Tổng kết & ra viện dành cho điều trị nội trú.";
      case "CASHIER" -> "Chọn người bệnh tại Thu dịch vụ → mở Viện phí. Kiểm tra dịch vụ và số tiền, chọn Tiền mặt, MoMo hoặc VNPay. Với tiền mặt, nhập tiền khách đưa để tính tiền trả lại. Với MoMo/VNPay, tạo yêu cầu rồi kiểm tra trạng thái; chỉ có phiếu thu sau xác nhận hợp lệ từ cổng. Giao dịch đang chờ khóa thu trùng. Tạm ứng và hoàn tiền có mục riêng.";
      case "NURSE" -> "Nhận bệnh & xếp giường để phân giường; Chăm sóc người bệnh để ghi theo dõi; Thực hiện thuốc để ghi nhận dùng thuốc theo y lệnh. Quản lý suất ăn và phiếu hỗ trợ ở cùng không gian.";
      case "PHARMACIST" -> "Vào Cấp đơn thuốc để kiểm tra đơn và cấp phát. Quản lý tồn kho để duyệt lĩnh, kiểm tra tồn; Nhận trả thuốc để xử lý phiếu trả. Kiểm tra đúng người bệnh và đơn trước khi xác nhận.";
      case "TECHNICIAN" -> "Tiếp nhận & lấy mẫu để nhận chỉ định. Thực hiện chỉ định và trả kết quả trong Cận lâm sàng; kết quả đã hoàn tất nằm ở Kết quả đã trả. Các phiếu lĩnh, cấp và nhận trả máu ở mục riêng.";
      default -> "Tổng quan có biểu đồ Grafana và tình hình toàn viện. Các mục nghiệp vụ mở từng không gian làm việc; Trạng thái hệ thống kiểm tra kết nối, Nhật ký giúp theo dõi thao tác, Vai trò & quyền mô tả phạm vi của 8 vai trò.";
    };
    return reply(
      guide,
      prompts,
      new Action("Mở công việc của tôi", page),
      new Action("Hướng dẫn nghiệp vụ", "guide")
    );
  }

  private static String status(String s) {
    return switch (s) {
      case "WAITING" -> "Chờ khám";
      case "CALLED" -> "Đã gọi số";
      case "EXAMINED" -> "Đã khám";
      case "EXAMINING" -> "Đang khám";
      case "WAITING_RESULTS" -> "Chờ kết quả";
      case "ADMISSION_ORDERED", "ADMISSION_PENDING" -> "Chờ nhập viện";
      case "ADMISSION_READY" -> "Đã lập bệnh án";
      case "INPATIENT" -> "Đang điều trị nội trú";
      case "COMPLETED" -> "Đã hoàn tất khám";
      case "NO_SHOW" -> "Không tới khám";
      case "CLOSED" -> "Đã kết thúc";
      default -> s;
    };
  }
}
