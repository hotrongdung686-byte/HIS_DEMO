package vn.his.clinical;

import static vn.his.shared.EncounterSupport.check;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.billing.BillingService;
import vn.his.insurance.DemoInsurancePolicy;
import vn.his.shared.Catalog;
import vn.his.shared.EncounterSupport;
import vn.his.shared.model.ClinicalOrder;
import vn.his.shared.model.Encounter;

@Service
@Transactional
public class ClinicalOrderService {

  private final EncounterSupport support;
  private final BillingService billing;

  public ClinicalOrderService(
    EncounterSupport support,
    BillingService billing
  ) {
    this.support = support;
    this.billing = billing;
  }

  public long benefit(Encounter e, long price, long covered) {
    return DemoInsurancePolicy.covered(
      e.payer,
      e.insurancePercent,
      price,
      covered
    );
  }

  public ClinicalOrder order(Long encounterId, String code) {
    var e = support.active(encounterId);
    var svc = Catalog.service(code).orElseThrow(() ->
      new IllegalArgumentException("Mã dịch vụ không hợp lệ")
    );
    var o = new ClinicalOrder();
    o.encounterId = e.id;
    o.name = svc.name();
    o.kind = svc.kind();
    o.price = svc.price();
    o.insurancePrice = svc.covered();
    o.insuranceAmount = benefit(e, svc.price(), svc.covered());
    support.store().clinicalOrders.save(o);
    support.audit("Chỉ định " + svc.name(), e.id);
    return o;
  }

  public void advance(Long oid, String result) {
    support.access().require("TECHNICIAN", "DOCTOR");
    var o = support.store().clinicalOrders.locked(oid).orElseThrow();
    var e = support.active(o.encounterId);
    check(!o.kind.equals("EXAM"), "Hoàn tất khám tại bệnh án");
    check(
      !support.store().refundRequests.existsByOrderIdAndStatus(oid, "PENDING"),
      "Đang chờ hoàn"
    );
    check(
      e.bed != null || o.receiptId != null,
      "Cần thanh toán phần chi phí trước thực hiện"
    );
    switch (o.status) {
      case "ORDERED" -> o.status = o.kind.equals("LAB")
        ? "SAMPLED"
        : "PROCESSING";
      case "SAMPLED" -> o.status = "PROCESSING";
      case "PROCESSING" -> {
        check(result != null && !result.isBlank(), "Nhập kết quả");
        o.resultText = result;
        o.status = "COMPLETED";
        support.event("RESULT_READY", e.id, "{\"orderId\":" + o.id + "}");
      }
      default -> throw new IllegalArgumentException("Trạng thái không hợp lệ");
    }
    support.audit("Xử lý CLS " + oid + " / " + o.status, e.id);
  }

  public int cancelUnpaidOrders(Long encounterId, String reason) {
    support.access().require("DOCTOR");
    var e = support.active(encounterId);
    billing.assertNoOnlinePayment(encounterId);
    check(reason != null && !reason.isBlank(), "Nhập lý do hủy chỉ định");
    var pending = support
      .orders(encounterId)
      .stream()
      .filter(o -> o.receiptId == null && o.status.equals("ORDERED"))
      .toList();
    check(!pending.isEmpty(), "Không có chỉ định chưa thu để hủy");
    for (var o : pending) {
      var lockedOrder = support
        .store()
        .clinicalOrders.locked(o.id)
        .orElseThrow();
      check(
        lockedOrder.receiptId == null && lockedOrder.status.equals("ORDERED"),
        "Dịch vụ đã thay đổi trạng thái"
      );
      lockedOrder.status = "CANCELLED";
    }
    support.audit(
      "Hủy " + pending.size() + " chỉ định chưa thu: " + reason.trim(),
      e.id
    );
    return pending.size();
  }
}
