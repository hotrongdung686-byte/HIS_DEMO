package vn.his.pharmacy;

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
public class PharmacyController {

  private final Workflow w;

  public PharmacyController(Workflow w) {
    this.w = w;
  }

  public record Rx(
    String drugCode,
    @Min(1) @Max(1000) int quantity,
    @NotBlank String instruction
  ) {}

  @PostMapping("/encounters/{id}/prescriptions")
  public void prescribe(@PathVariable Long id, @Valid @RequestBody Rx i) {
    w.prescribe(id, i.drugCode, i.quantity, i.instruction);
  }

  @PostMapping("/prescriptions/{id}/dispense")
  public void dispense(@PathVariable Long id) {
    w.dispense(id);
  }

  public record Transfer(
    @NotNull Long fromItemId,
    @NotNull Long toItemId,
    @Min(1) int quantity
  ) {}

  @PostMapping("/transfers")
  public StockTransfer transfer(@Valid @RequestBody Transfer i) {
    w.access().require("PHARMACIST", "NURSE");
    Workflow.check(!i.fromItemId.equals(i.toItemId), "Hai kho phải khác nhau");
    var from = w.store().stockItems.findById(i.fromItemId).orElseThrow();
    var to = w.store().stockItems.findById(i.toItemId).orElseThrow();
    Workflow.check(from.code.equals(to.code), "Mặt hàng không khớp");
    var t = new StockTransfer();
    t.fromItemId = from.id;
    t.toItemId = to.id;
    t.quantity = i.quantity;
    w.store().stockTransfers.save(t);
    w.audit("Tạo phiếu lĩnh " + t.id, null);
    return t;
  }

  @PostMapping("/transfers/{id}/approve")
  public void approve(@PathVariable Long id) {
    w.access().require("PHARMACIST");
    var t = w.store().stockTransfers.locked(id).orElseThrow();
    Workflow.check(t.status.equals("PENDING"), "Phiếu đã xử lý");
    var from = w.store().stockItems.locked(t.fromItemId).orElseThrow();
    Workflow.check(from.quantity >= t.quantity, "Không đủ tồn");
    from.quantity -= t.quantity;
    t.status = "IN_TRANSIT";
    w.audit("Duyệt xuất kho " + id, null);
  }

  @PostMapping("/transfers/{id}/receive")
  public void receive(@PathVariable Long id) {
    w.access().require("PHARMACIST", "NURSE");
    var t = w.store().stockTransfers.locked(id).orElseThrow();
    Workflow.check(t.status.equals("IN_TRANSIT"), "Phiếu không đang chuyển");
    var to = w.store().stockItems.locked(t.toItemId).orElseThrow();
    to.quantity += t.quantity;
    t.status = "RECEIVED";
    w.audit("Xác nhận nhập kho " + id, null);
  }
}
