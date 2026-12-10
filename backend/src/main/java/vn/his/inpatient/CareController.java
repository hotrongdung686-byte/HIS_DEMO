package vn.his.inpatient;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.*;
import vn.his.shared.repo.CareTaskRepository;

@RestController
@RequestMapping("/api/care-tasks")
@Transactional
public class CareController {

  private final Workflow w;
  private final CareTaskRepository tasks;
  private final MedicationAdministrationRepository administrations;

  public CareController(
    Workflow w,
    CareTaskRepository tasks,
    MedicationAdministrationRepository administrations
  ) {
    this.w = w;
    this.tasks = tasks;
    this.administrations = administrations;
  }

  @GetMapping
  public List<CareTask> list() {
    return tasks.findAll();
  }

  public record Request(
    @NotNull Long encounterId,
    @NotBlank String type,
    @Min(1) @Max(1000) int quantity,
    Long prescriptionId,
    @NotBlank @Size(max = 3000) String note
  ) {}

  @PostMapping
  public CareTask request(@Valid @RequestBody Request i) {
    w.access().require("DOCTOR", "NURSE");
    var e = w.active(i.encounterId);
    Workflow.check(e.bed != null, "Chỉ dùng cho NB nội trú");
    Workflow.check(
      List.of("MEAL", "BLOOD", "BLOOD_RETURN", "DRUG_RETURN").contains(i.type),
      "Loại phiếu không hợp lệ"
    );
    if (i.type.equals("DRUG_RETURN")) {
      Workflow.check(i.prescriptionId != null, "Chọn đơn thuốc đã cấp");
      var rx = w.store().prescriptions.findById(i.prescriptionId).orElseThrow();
      Workflow.check(
        rx.encounterId.equals(e.id) && rx.status.equals("DISPENSED"),
        "Đơn chưa cấp hoặc sai NB"
      );
      int reserved = tasks
        .findAll()
        .stream()
        .filter(
          t ->
            i.prescriptionId.equals(t.prescriptionId) &&
            t.type.equals("DRUG_RETURN")
        )
        .mapToInt(t -> t.quantity)
        .sum();
      Workflow.check(
        reserved +
          i.quantity +
          administrations
            .findAll()
            .stream()
            .filter(a -> a.prescriptionId.equals(rx.id))
            .mapToInt(a -> a.quantity)
            .sum() <=
          rx.quantity,
        "Vượt số lượng đã cấp"
      );
    }
    var t = new CareTask();
    t.encounterId = e.id;
    t.type = i.type;
    t.quantity = i.quantity;
    t.prescriptionId = i.prescriptionId;
    t.note = i.note;
    tasks.save(t);
    w.audit("Lập phiếu hỗ trợ " + i.type, e.id);
    return t;
  }

  @PostMapping("/{id}/advance")
  public void advance(
    @PathVariable Long id,
    @RequestBody Map<String, String> input
  ) {
    var t = tasks.locked(id).orElseThrow();
    w.active(t.encounterId);
    if (t.status.equals("REQUESTED")) {
      if (t.type.equals("MEAL")) w.access().require("NURSE");
      else if (t.type.equals("DRUG_RETURN")) w.access().require("PHARMACIST");
      else w.access().require("TECHNICIAN");
      String note = input.getOrDefault("approvalNote", "");
      Workflow.check(!note.isBlank(), "Nhập kết quả kiểm tra / xác nhận duyệt");
      t.approvalNote = note;
      if (t.type.equals("DRUG_RETURN")) {
        String drugCode = t.prescriptionId != null
          ? w.store().prescriptions.findById(t.prescriptionId).map(rx -> rx.drugCode).orElse("DEMO-A")
          : "DEMO-A";
        var item = w
          .store()
          .stockItems.lockedByCodeAndWarehouse(drugCode, "PHARMACY")
          .stream()
          .findFirst()
          .orElseThrow();
        item.quantity += t.quantity;
        t.status = "COMPLETED";
      } else if (t.type.equals("BLOOD_RETURN")) t.status = "COMPLETED";
      else t.status = "APPROVED";
    } else if (t.status.equals("APPROVED")) {
      if (t.type.equals("MEAL")) w.access().require("NURSE");
      else w.access().require("TECHNICIAN");
      t.status = "ISSUED";
    } else if (t.status.equals("ISSUED")) {
      w.access().require("NURSE");
      t.status = "COMPLETED";
    } else throw new IllegalArgumentException("Phiếu đã hoàn tất");
    w.audit("Xử lý phiếu " + t.type + " / " + t.status, t.encounterId);
  }
}
