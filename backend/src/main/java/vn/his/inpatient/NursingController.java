package vn.his.inpatient;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.repo.CareTaskRepository;

@RestController
@RequestMapping("/api/nursing")
@Transactional
public class NursingController {

  private final Workflow w;
  private final MedicationAdministrationRepository administrations;
  private final CareTaskRepository care;

  public NursingController(
    Workflow w,
    MedicationAdministrationRepository administrations,
    CareTaskRepository care
  ) {
    this.w = w;
    this.administrations = administrations;
    this.care = care;
  }

  @GetMapping("/administrations")
  public List<MedicationAdministration> list() {
    w.access().require("NURSE", "DOCTOR", "PHARMACIST");
    return administrations.findAll();
  }

  public record Given(
    @NotNull Long prescriptionId,
    @Min(1) int quantity,
    @NotBlank @Size(max = 2000) String note
  ) {}

  @PostMapping("/administrations")
  public MedicationAdministration given(@Valid @RequestBody Given input) {
    w.access().require("NURSE");
    var rx = w
      .store()
      .prescriptions.findById(input.prescriptionId)
      .orElseThrow();
    var e = w.active(rx.encounterId);
    Workflow.check(
      e.bed != null && rx.status.equals("DISPENSED"),
      "Cần NB nội trú và đơn đã cấp"
    );
    int used = administrations
      .findAll()
      .stream()
      .filter(a -> a.prescriptionId.equals(rx.id))
      .mapToInt(a -> a.quantity)
      .sum();
    int returned = care
      .findAll()
      .stream()
      .filter(
        t -> rx.id.equals(t.prescriptionId) && t.type.equals("DRUG_RETURN")
      )
      .mapToInt(t -> t.quantity)
      .sum();
    Workflow.check(
      input.quantity <= rx.quantity - used - returned,
      "Vượt lượng thuốc chưa dùng/chưa yêu cầu trả"
    );
    var a = new MedicationAdministration();
    a.encounterId = e.id;
    a.prescriptionId = rx.id;
    a.quantity = input.quantity;
    a.note = input.note;
    a.actor = w.access().actor();
    administrations.save(a);
    w.audit("Điều dưỡng ghi nhận dùng thuốc mô phỏng #" + rx.id, e.id);
    return a;
  }
}
