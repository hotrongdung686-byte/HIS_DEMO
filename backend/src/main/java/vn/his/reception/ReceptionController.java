package vn.his.reception;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@RestController
@RequestMapping("/api")
@Transactional
public class ReceptionController {

  private final ReceptionService reception;
  private final EncounterSupport support;
  private final com.fasterxml.jackson.databind.ObjectMapper json;

  public ReceptionController(
    ReceptionService reception,
    EncounterSupport support,
    com.fasterxml.jackson.databind.ObjectMapper json
  ) {
    this.reception = reception;
    this.support = support;
    this.json = json;
  }

  public record PatientInput(
    @NotBlank @Size(max = 120) String name,
    @Min(1900) @Max(2100) int birthYear,
    @NotBlank String sex,
    @Size(max = 30) String phone,
    @Size(max = 500) String allergy,
    String insuranceNumber,
    String insuranceUntil,
    String birthDate,
    @Size(max = 500) String address,
    @Size(max = 30) String nationalId,
    @Size(max = 100) String occupation,
    @Size(max = 120) String guardian,
    @Size(max = 80) String nationality
  ) {}

  @PostMapping("/patients")
  public Patient patient(@Valid @RequestBody PatientInput i) {
    support.access().require("RECEPTION");
    Workflow.check(
      i.birthYear <= java.time.LocalDate.now().getYear(),
      "Năm sinh ở tương lai"
    );
    var p = new Patient();
    applyPatient(p, i);
    support.store().patients.save(p);
    support.audit("Tạo hồ sơ NB " + p.id, null);
    return p;
  }

  private void applyPatient(Patient p, PatientInput i) {
    Workflow.check(
      i.birthYear <= java.time.LocalDate.now().getYear(),
      "Năm sinh ở tương lai"
    );
    Workflow.check(
      List.of("Nam", "Nữ", "Khác").contains(i.sex),
      "Giới tính không hợp lệ"
    );
    if (i.birthDate != null && !i.birthDate.isBlank()) {
      var dob = java.time.LocalDate.parse(i.birthDate);
      Workflow.check(
        !dob.isAfter(java.time.LocalDate.now()) && dob.getYear() == i.birthYear,
        "Ngày sinh không khớp năm sinh hoặc ở tương lai"
      );
    }
    p.name = i.name.trim();
    p.birthYear = i.birthYear;
    p.sex = i.sex;
    p.phone = i.phone;
    p.allergy = i.allergy;
    p.insuranceNumber = i.insuranceNumber;
    p.insuranceUntil = i.insuranceUntil;
    p.birthDate = i.birthDate;
    p.address = i.address;
    p.nationalId = i.nationalId;
    p.occupation = i.occupation;
    p.guardian = i.guardian;
    p.nationality = i.nationality;
  }

  @PutMapping("/patients/{id}")
  public Patient update(
    @PathVariable Long id,
    @Valid @RequestBody PatientInput i
  ) {
    support.access().require("RECEPTION");
    var p = support.store().patients.locked(id).orElseThrow();
    applyPatient(p, i);
    support.audit("Điều chỉnh hồ sơ hành chính NB " + id, null);
    return p;
  }

  public record Registration(
    @NotNull Long patientId,
    @NotBlank String payer,
    @Min(0) @Max(100) int insurancePercent,
    @NotBlank String room,
    boolean priority,
    @Size(max = 1000) String reason,
    @Size(max = 1000) String receptionNote,
    @Size(max = 40) String visitType,
    @Size(max = 1000) String vitals,
    @Size(max = 100000) String intakeDetails
  ) {}

  @PostMapping("/encounters")
  public Encounter register(@Valid @RequestBody Registration i) {
    String details = validateDetails(i.intakeDetails);
    var e = reception.register(
      i.patientId,
      i.payer,
      i.insurancePercent,
      i.room,
      i.priority
    );
    e.reason = i.reason;
    e.receptionNote = i.receptionNote;
    e.visitType = i.visitType;
    e.vitals = i.vitals;
    e.intakeDetails = details;
    if (hasDetailFlag(e.intakeDetails, "cardHeld")) e.cardHeld = detailFlag(
      e.intakeDetails,
      "cardHeld"
    );
    if (i.reason != null && !i.reason.isBlank()) e.clinicalNote =
      "Lý do đến khám: " + i.reason;
    return e;
  }

  public record Booking(
    @NotNull Long patientId,
    @NotBlank String room,
    @NotBlank String appointmentAt,
    String reason
  ) {}

  @PostMapping("/appointments")
  public Appointment book(@Valid @RequestBody Booking i) {
    support.access().require("RECEPTION");
    var p = support.store().patients.findById(i.patientId).orElseThrow();
    var at = java.time.OffsetDateTime.parse(i.appointmentAt);
    Workflow.check(
      at.toInstant().isAfter(java.time.Instant.now()),
      "Lịch phải ở tương lai"
    );
    Workflow.check(
      !support
        .store()
        .appointments.existsByPatientIdAndAppointmentAtAndStatus(
          p.id,
          i.appointmentAt,
          "BOOKED"
        ),
      "Lịch trùng"
    );
    var a = new Appointment();
    a.patientId = p.id;
    a.patientName = p.name;
    a.room = i.room;
    a.appointmentAt = i.appointmentAt;
    a.reason = i.reason;
    support.store().appointments.save(a);
    support.audit("Đặt lịch " + a.id, null);
    return a;
  }

  @PostMapping("/appointments/{id}/checkin")
  public Encounter checkin(
    @PathVariable Long id,
    @RequestBody Map<String, String> input
  ) {
    support.access().require("RECEPTION");
    var a = support.store().appointments.findById(id).orElseThrow();
    Workflow.check(a.status.equals("BOOKED"), "Lịch đã xử lý");
    String details = validateDetails(input.get("intakeDetails"));
    String vitals = input.getOrDefault("vitals", "");
    Workflow.check(vitals.length() <= 1000, "Sinh hiệu tối đa 1000 ký tự");
    int percent;
    try {
      percent = Integer.parseInt(input.getOrDefault("insurancePercent", "80"));
    } catch (NumberFormatException ex) {
      throw new IllegalArgumentException("Mức hưởng BHYT không hợp lệ");
    }
    var e = reception.register(
      a.patientId,
      input.getOrDefault("payer", "SELF"),
      percent,
      a.room,
      Boolean.parseBoolean(input.getOrDefault("priority", "false"))
    );
    e.reason = input.getOrDefault("reason", a.reason);
    e.receptionNote = input.getOrDefault("receptionNote", "");
    e.visitType = input.getOrDefault("visitType", "Đặt hẹn");
    e.vitals = vitals;
    e.intakeDetails = details;
    if (hasDetailFlag(e.intakeDetails, "cardHeld")) e.cardHeld = detailFlag(
      e.intakeDetails,
      "cardHeld"
    );
    if (e.reason != null) e.clinicalNote = "Lý do đến khám: " + e.reason;
    a.status = "CHECKED_IN";
    return e;
  }

  private String validateDetails(String value) {
    if (value == null || value.isBlank()) return "{}";
    Workflow.check(
      value.length() <= 100000,
      "Phiếu tiếp nhận vượt quá dung lượng cho phép"
    );
    try {
      var node = json.readTree(value);
      Workflow.check(
        node != null && node.isObject(),
        "Thông tin tiếp nhận phải là một đối tượng"
      );
      if (node.has("beneficiaries")) {
        var beneficiaries = node.get("beneficiaries");
        Workflow.check(
          beneficiaries.isArray() && beneficiaries.size() <= 30,
          "Tối đa 30 người thụ hưởng"
        );
        for (var person : beneficiaries) {
          Workflow.check(
            person.isObject() &&
              !person.path("name").asText().isBlank() &&
              !person.path("relation").asText().isBlank(),
            "Người thụ hưởng cần họ tên và mối quan hệ"
          );
        }
      }
      return json.writeValueAsString(node);
    } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
      throw new IllegalArgumentException(
        "Thông tin tiếp nhận không đúng định dạng"
      );
    }
  }

  private boolean hasDetailFlag(String value, String name) {
    try {
      return json.readTree(value).has(name);
    } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
      return false;
    }
  }

  private boolean detailFlag(String value, String name) {
    try {
      return json.readTree(value).path(name).asBoolean(false);
    } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
      return false;
    }
  }

  @PostMapping("/appointments/{id}/cancel")
  public void cancel(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    support.access().require("RECEPTION");
    var a = support.store().appointments.findById(id).orElseThrow();
    Workflow.check(a.status.equals("BOOKED"), "Lịch đã xử lý");
    Workflow.check(!i.getOrDefault("reason", "").isBlank(), "Nhập lý do");
    a.status = "CANCELLED";
    support.audit("Hủy lịch " + id + ": " + i.get("reason"), null);
  }
}
