package vn.his.clinical;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.billing.BillingService;
import vn.his.shared.*;
import vn.his.shared.model.*;

@RestController
@RequestMapping("/api")
@Transactional
public class ClinicalController {

  private final EncounterSupport support;
  private final ClinicalOrderService orders;
  private final EncounterLifecycleService lifecycle;
  private final BillingService billing;

  public ClinicalController(
    EncounterSupport support,
    ClinicalOrderService orders,
    EncounterLifecycleService lifecycle,
    BillingService billing
  ) {
    this.support = support;
    this.orders = orders;
    this.lifecycle = lifecycle;
    this.billing = billing;
  }

  public record Exam(
    @NotBlank @Size(max = 250) String diagnosis,
    @Size(max = 8000) String clinicalNote,
    String vitals,
    @NotBlank String disposition,
    String followup
  ) {}

  @PutMapping("/encounters/{id}/exam")
  public Encounter exam(@PathVariable Long id, @Valid @RequestBody Exam i) {
    support.access().require("DOCTOR");
    var e = support.active(id);
    Workflow.check(
      List.of(
        "COMPLETE",
        "OUTPATIENT",
        "TRANSFER_ROOM",
        "REFER",
        "ADMIT",
        "NO_SHOW"
      ).contains(i.disposition),
      "Hướng xử trí không hợp lệ"
    );
    e.diagnosis = i.diagnosis;
    e.clinicalNote = i.clinicalNote;
    e.vitals = i.vitals;
    e.disposition = i.disposition;
    e.followup = i.followup;
    if (!i.disposition.equals("NO_SHOW")) support
      .orders(id)
      .stream()
      .filter(o -> o.kind.equals("EXAM") && !o.status.equals("CANCELLED"))
      .forEach(o -> o.status = "COMPLETED");
    e.status = i.disposition.equals("NO_SHOW")
      ? "NO_SHOW"
      : i.disposition.equals("ADMIT")
        ? "ADMISSION_ORDERED"
        : e.bed != null
          ? "INPATIENT"
          : "EXAMINED";
    support.audit("Lưu khám / " + i.disposition, id);
    return e;
  }

  @PostMapping("/encounters/{id}/call")
  public void call(@PathVariable Long id) {
    support.access().require("DOCTOR", "NURSE", "RECEPTION");
    var e = support.active(id);
    Workflow.check(
      e.status.equals("WAITING") || e.status.equals("CALLED"),
      "Không ở hàng đợi"
    );
    e.status = "CALLED";
    support.audit("Gọi số khám " + id, id);
  }

  @PostMapping("/encounters/{id}/room")
  public void room(@PathVariable Long id, @RequestBody Map<String, String> i) {
    support.access().require("DOCTOR", "RECEPTION");
    var e = support.active(id);
    Workflow.check(
      e.bed == null,
      "NB đang nội trú, hãy dùng chuyển khoa/giường"
    );
    String room = i.getOrDefault("room", "").trim();
    Workflow.check(!room.isBlank(), "Chọn phòng");
    Workflow.check(!room.equals(e.room), "NB đang ở phòng khám này");
    e.room = room;
    e.status = "WAITING";
    orders.order(id, "EXAM");
    support.audit("Chuyển phòng khám -> " + room, id);
  }

  @PostMapping("/encounters/{id}/orders")
  public ClinicalOrder order(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    support.access().require("DOCTOR");
    return orders.order(id, i.get("code"));
  }

  @PostMapping("/orders/{id}/cancel")
  public void cancel(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    support.access().require("DOCTOR");
    var o = support.store().clinicalOrders.locked(id).orElseThrow();
    support.active(o.encounterId);
    billing.assertNoOnlinePayment(o.encounterId);
    Workflow.check(
      o.receiptId == null && o.status.equals("ORDERED"),
      "Chỉ hủy DV chưa thu/chưa thực hiện"
    );
    Workflow.check(!i.getOrDefault("reason", "").isBlank(), "Nhập lý do");
    o.status = "CANCELLED";
    support.audit("Hủy chỉ định " + id + ": " + i.get("reason"), o.encounterId);
  }

  @PostMapping("/encounters/{id}/cancel-unpaid")
  public Map<String, Object> cancelUnpaid(
    @PathVariable Long id,
    @RequestBody(required = false) Map<String, String> i
  ) {
    String reason = i == null ? "" : i.getOrDefault("reason", "");
    int count = orders.cancelUnpaidOrders(id, reason);
    return Map.of("cancelled", count);
  }

  @PostMapping("/encounters/{id}/close")
  public void close(@PathVariable Long id, @RequestBody Map<String, String> i) {
    lifecycle.close(id, i.getOrDefault("outcome", "Hoàn thành điều trị"));
  }

  @PostMapping("/encounters/{id}/card-return")
  public void card(@PathVariable Long id) {
    support.access().require("CASHIER", "RECEPTION");
    var e = support.active(id);
    billing.assertNoOnlinePayment(id);
    Workflow.check(e.cardHeld, "Đợt khám không giữ thẻ BHYT");
    Workflow.check(
      support
        .orders(id)
        .stream()
        .noneMatch(o -> o.receiptId == null && !o.status.equals("CANCELLED")),
      "Cần thanh toán trước trả thẻ"
    );
    e.cardHeld = false;
    support.audit("Trả thẻ BHYT", id);
  }
}
