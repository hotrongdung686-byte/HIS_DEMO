package vn.his.pharmacy;

import static vn.his.shared.EncounterSupport.check;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.Catalog;
import vn.his.shared.EncounterSupport;
import vn.his.shared.model.Prescription;

@Service
@Transactional
public class PharmacyService {

  private final EncounterSupport support;

  public PharmacyService(EncounterSupport support) {
    this.support = support;
  }

  public void prescribe(Long id, int qty, String instruction) {
    prescribe(id, "DEMO-A", qty, instruction);
  }

  public void prescribe(Long id, String drugCode, int qty, String instruction) {
    support.access().require("DOCTOR");
    support.active(id);
    check(
      qty > 0 && qty <= 1000 && instruction != null && !instruction.isBlank(),
      "Đơn không hợp lệ"
    );
    String code =
      drugCode == null || drugCode.isBlank() ? "DEMO-A" : drugCode.trim();
    var def = Catalog.stock(code).orElseThrow(() ->
      new IllegalArgumentException("Mã thuốc / vật tư không hợp lệ")
    );
    var r = new Prescription();
    r.encounterId = id;
    r.drugCode = def.code();
    r.name = def.name();
    r.quantity = qty;
    r.instruction = instruction.trim();
    support.store().prescriptions.save(r);
    support.audit(
      "Kê đơn " + def.name() + " (" + qty + " " + def.unit() + ")",
      id
    );
  }

  public void dispense(Long rid) {
    support.access().require("PHARMACIST");
    var r = support.store().prescriptions.locked(rid).orElseThrow();
    var e = support.active(r.encounterId);
    check(r.status.equals("PENDING"), "Đã cấp đơn");
    check(
      e.bed != null ||
        support
          .orders(r.encounterId)
          .stream()
          .noneMatch(o -> o.receiptId == null && !o.status.equals("CANCELLED")),
      "Cần thanh toán chi phí trước cấp thuốc"
    );
    var stock = support
      .store()
      .stockItems.lockedByCodeAndWarehouse(r.drugCode, "PHARMACY")
      .stream()
      .findFirst()
      .orElseThrow();
    check(stock.quantity >= r.quantity, "Không đủ tồn");
    stock.quantity -= r.quantity;
    r.status = "DISPENSED";
    support.audit("Cấp đơn " + rid, r.encounterId);
  }
}
