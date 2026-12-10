package vn.his.portal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@RestController
@RequestMapping("/api/portal")
@Transactional
public class PortalController {

  private final Store s;
  private final PortalAccountRepository accounts;
  private final Workflow workflow;

  public PortalController(
    Store s,
    PortalAccountRepository accounts,
    Workflow workflow
  ) {
    this.s = s;
    this.accounts = accounts;
    this.workflow = workflow;
  }

  private Long patientId() {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    String username =
      auth.getPrincipal() instanceof Jwt jwt
        ? jwt.getClaimAsString("preferred_username")
        : auth.getName();
    return accounts
      .findById(username)
      .orElseThrow(() ->
        new AccessDeniedException("Chưa liên kết hồ sơ người bệnh")
      )
      .patientId;
  }

  @GetMapping("/me")
  public Map<String, Object> me() {
    Long id = patientId();
    var encounters = s.encounters
      .findAll()
      .stream()
      .filter(e -> e.patientId.equals(id))
      .toList();
    var ids = encounters
      .stream()
      .map(e -> e.id)
      .toList();
    return Map.of(
      "patient",
      s.patients.findById(id).orElseThrow(),
      "encounters",
      encounters,
      "appointments",
      s.appointments
        .findAll()
        .stream()
        .filter(a -> a.patientId.equals(id))
        .toList(),
      "results",
      s.clinicalOrders
        .findAll()
        .stream()
        .filter(
          o ->
            ids.contains(o.encounterId) &&
            o.status.equals("COMPLETED") &&
            !o.kind.equals("EXAM")
        )
        .toList(),
      "prescriptions",
      s.prescriptions
        .findAll()
        .stream()
        .filter(rx -> ids.contains(rx.encounterId))
        .toList(),
      "receipts",
      s.receipts
        .findAll()
        .stream()
        .filter(r -> ids.contains(r.encounterId))
        .toList()
    );
  }

  public record Booking(
    @NotBlank String room,
    @NotBlank String appointmentAt,
    @NotBlank @Size(max = 1000) String reason
  ) {}

  @PostMapping("/appointments")
  public Appointment book(@Valid @RequestBody Booking i) {
    Long pid = patientId();
    Workflow.check(
      List.of("Nội tổng hợp", "Ngoại tổng hợp", "Nhi").contains(i.room),
      "Phòng khám không hợp lệ"
    );
    var time = java.time.OffsetDateTime.parse(i.appointmentAt).toInstant();
    Workflow.check(
      time.isAfter(java.time.Instant.now()),
      "Chọn lịch trong tương lai"
    );
    Workflow.check(
      s.appointments
        .findAll()
        .stream()
        .noneMatch(
          a ->
            a.patientId.equals(pid) &&
            a.status.equals("BOOKED") &&
            java.time.OffsetDateTime.parse(a.appointmentAt)
              .toInstant()
              .equals(time)
        ),
      "Đã có lịch trùng"
    );
    var a = new Appointment();
    a.patientId = pid;
    a.patientName = s.patients.findById(pid).orElseThrow().name;
    a.room = i.room;
    a.appointmentAt = i.appointmentAt;
    a.reason = i.reason;
    s.appointments.save(a);
    workflow.audit("Người bệnh đặt lịch " + a.id, null);
    return a;
  }

  @PostMapping("/appointments/{id}/cancel")
  public void cancel(@PathVariable Long id) {
    var pid = patientId();
    var a = s.appointments.findById(id).orElseThrow();
    if (!a.patientId.equals(pid)) throw new AccessDeniedException(
      "Không phải lịch hẹn của bạn"
    );
    Workflow.check(a.status.equals("BOOKED"), "Lịch đã được xử lý");
    a.status = "CANCELLED";
    workflow.audit("Người bệnh hủy lịch " + id, null);
  }
}
