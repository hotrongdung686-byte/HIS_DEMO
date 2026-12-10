package vn.his.inpatient;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@RestController
@RequestMapping("/api/encounters")
@Transactional
public class InpatientController {

  private final Workflow w;

  public InpatientController(Workflow w) {
    this.w = w;
  }

  @PostMapping("/{id}/admission-file")
  public void file(@PathVariable Long id) {
    w.access().require("RECEPTION");
    var e = w.active(id);
    Workflow.check(
      e.status.equals("ADMISSION_ORDERED"),
      "Cần chỉ định nhập viện"
    );
    Workflow.check(
      w
        .orders(id)
        .stream()
        .noneMatch(o -> o.receiptId == null && !o.status.equals("CANCELLED")),
      "Thanh toán chi phí ngoại trú trước lập BA"
    );
    e.admissionFile = true;
    e.status = "ADMISSION_READY";
    w.audit("KHTH tiếp nhận thẻ và lập bệnh án", id);
  }

  @PostMapping("/{id}/admit")
  public void admit(@PathVariable Long id, @RequestBody Map<String, String> i) {
    w.access().require("NURSE");
    var e = w.active(id);
    Workflow.check(
      e.admissionFile && e.bed == null,
      "Cần lập bệnh án hoặc đã nhập viện"
    );
    String bed = i.get("bed"),
      department = i.get("department");
    Workflow.check(
      beds().contains(bed) && department != null && !department.isBlank(),
      "Giường/khoa không hợp lệ"
    );
    Workflow.check(
      w
        .store()
        .encounters.findAll()
        .stream()
        .noneMatch(x -> !x.closed && bed.equals(x.bed)),
      "Giường đang sử dụng"
    );
    Workflow.check(e.depositBalance > 0, "Cần tạm ứng nhập viện");
    e.bed = bed;
    e.department = department;
    e.status = "INPATIENT";
    w.audit("Nhận bệnh / xếp giường " + bed, id);
  }

  @PostMapping("/{id}/ward-transfer")
  public void transfer(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    w.access().require("NURSE", "DOCTOR");
    var e = w.active(id);
    Workflow.check(e.bed != null, "NB chưa nội trú");
    String bed = i.get("bed");
    Workflow.check(
      beds().contains(bed) &&
        w
          .store()
          .encounters.findAll()
          .stream()
          .noneMatch(x -> !x.closed && bed.equals(x.bed)),
      "Giường không hợp lệ/đang sử dụng"
    );
    e.bed = bed;
    e.department = i.get("department");
    w.audit("Chuyển khoa/giường " + bed, id);
  }

  @PostMapping("/{id}/progress")
  public void progress(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    w.access().require("DOCTOR", "NURSE");
    var e = w.active(id);
    Workflow.check(e.bed != null, "Chưa nhập viện");
    var text = i.getOrDefault("text", "");
    Workflow.check(
      !text.isBlank() && text.length() < 3000,
      "Nhập diễn biến dưới 3000 ký tự"
    );
    e.progress =
      java.time.Instant.now() +
      " | " +
      w.access().actor() +
      ": " +
      text +
      "\n" +
      (e.progress == null ? "" : e.progress);
    w.audit("Ghi diễn biến điều trị/chăm sóc", id);
  }

  @PostMapping("/{id}/archive")
  public void archive(@PathVariable Long id) {
    w.access().require("RECEPTION");
    var e = w.encounter(id);
    Workflow.check(e.closed && !e.archived, "Cần kết thúc BA hoặc đã lưu trữ");
    e.archived = true;
    w.audit("KHTH xác nhận và lưu trữ bệnh án", id);
  }

  public static List<String> beds() {
    return List.of(
      "Nội A-01",
      "Nội A-02",
      "Nội B-01",
      "Ngoại A-01",
      "Ngoại A-02",
      "Nhi A-01"
    );
  }
}
