package vn.his.billing;

import static vn.his.shared.EncounterSupport.check;

import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.EncounterSupport;
import vn.his.shared.model.ClinicalOrder;
import vn.his.shared.model.Encounter;
import vn.his.shared.model.Receipt;
import vn.his.shared.model.RefundRequest;

@Service
@Transactional
public class BillingService {

  private final EncounterSupport support;
  private final OnlinePaymentRepository onlinePayments;

  public BillingService(
    EncounterSupport support,
    OnlinePaymentRepository onlinePayments
  ) {
    this.support = support;
    this.onlinePayments = onlinePayments;
  }

  public Receipt receipt(
    Encounter e,
    String type,
    long amount,
    String method,
    String reason
  ) {
    var r = new Receipt();
    r.encounterId = e.id;
    r.type = type;
    r.amount = amount;
    r.method = method;
    r.reason = reason;
    support.store().receipts.save(r);
    return r;
  }

  public void assertNoOnlinePayment(Long id) {
    check(
      !onlinePayments.existsByEncounterIdAndStatusIn(
        id,
        Set.of("CREATING", "PENDING", "REVIEW")
      ),
      "Đang có giao dịch trực tuyến chờ xác minh/đối soát. Kiểm tra kết quả trước khi thu hoặc thay đổi số dư."
    );
  }

  public void deposit(Long id, long amount, String method) {
    support.access().require("CASHIER");
    var e = support.active(id);
    assertNoOnlinePayment(id);
    check(
      Set.of("CASH", "BANK").contains(method),
      "Phương thức thu trực tiếp không hợp lệ"
    );
    check(amount > 0 && amount <= 1000000000L, "Số tiền không hợp lệ");
    e.depositBalance = Math.addExact(e.depositBalance, amount);
    receipt(e, "DEPOSIT", amount, method, "");
    support.audit("Thu tạm ứng " + amount, id);
  }

  public void returnDeposit(Long id, String reason) {
    support.access().require("CASHIER");
    var e = support.active(id);
    assertNoOnlinePayment(id);
    check(e.depositBalance > 0, "Không có số dư");
    check(reason != null && !reason.isBlank(), "Nhập lý do");
    receipt(e, "DEPOSIT_REFUND", -e.depositBalance, "CASH", reason);
    e.depositBalance = 0;
    support.audit("Hoàn tạm ứng", id);
  }

  public Receipt pay(
    Long id,
    int percent,
    long sponsor,
    long other,
    String source,
    String method
  ) {
    support.access().require("CASHIER");
    var e = support.active(id);
    assertNoOnlinePayment(id);
    check(
      Set.of("CASH", "BANK").contains(method),
      "MoMo/VNPay phải được xác minh qua cổng thanh toán"
    );
    var list = support
      .orders(id)
      .stream()
      .filter(o -> o.receiptId == null && !o.status.equals("CANCELLED"))
      .toList();
    return settlePayment(e, list, percent, sponsor, other, source, method);
  }

  // Only invoked after cashier authorization or verified server-to-server payment.
  public Receipt settlePayment(
    Encounter e,
    List<ClinicalOrder> list,
    int percent,
    long sponsor,
    long other,
    String source,
    String method
  ) {
    Long id = e.id;
    check(
      percent >= 0 &&
        percent <= 100 &&
        sponsor >= 0 &&
        other >= 0 &&
        sponsor <= 1000000000L &&
        other <= 1000000000L,
      "Miễn giảm / nguồn hỗ trợ không hợp lệ"
    );
    check(
      sponsor == 0 || (source != null && !source.isBlank()),
      "Nhập nguồn tài trợ"
    );
    check(!list.isEmpty(), "Không có dịch vụ chờ thu");
    long gross = list
        .stream()
        .mapToLong(o -> o.price)
        .sum(),
      insurance = list
        .stream()
        .mapToLong(o -> o.insuranceAmount)
        .sum(),
      base = gross - insurance,
      discount = (base * percent) / 100,
      net = base - discount - sponsor - other;
    check(net >= 0, "Hỗ trợ vượt phần NB phải trả");
    long used = Math.min(net, e.depositBalance),
      refund = e.depositBalance - used;
    var r = receipt(e, "PAYMENT", net - used, method, "");
    r.gross = gross;
    r.insurance = insurance;
    r.discount = discount;
    r.sponsor = sponsor;
    r.otherSupport = other;
    r.source = source;
    r.depositUsed = used;
    r.depositRefund = refund;
    long remaining = net;
    for (int i = 0; i < list.size(); i++) {
      var o = list.get(i);
      long allocation =
        i == list.size() - 1
          ? remaining
          : base == 0
            ? 0
            : (net * (o.price - o.insuranceAmount)) / base;
      remaining -= allocation;
      o.patientPaid = allocation;
      o.receiptId = r.id;
    }
    if (refund > 0) receipt(
      e,
      "DEPOSIT_REFUND",
      -refund,
      method,
      "Hoàn dư khi thanh toán"
    );
    e.depositBalance = 0;
    support.audit("Thanh toán " + r.id, id);
    return r;
  }

  public RefundRequest refund(Long oid, String reason) {
    support.access().require("CASHIER");
    var o = support.store().clinicalOrders.locked(oid).orElseThrow();
    support.active(o.encounterId);
    check(
      o.receiptId != null && !o.refunded && o.status.equals("ORDERED"),
      "Chỉ hoàn DV đã thu và chưa thực hiện"
    );
    check(reason != null && !reason.isBlank(), "Nhập lý do");
    check(
      !support.store().refundRequests.existsByOrderIdAndStatus(oid, "PENDING"),
      "Đã có yêu cầu hoàn"
    );
    var r = new RefundRequest();
    r.encounterId = o.encounterId;
    r.orderId = oid;
    r.amount = o.patientPaid;
    r.reason = reason;
    support.store().refundRequests.save(r);
    support.audit("Yêu cầu hoàn " + oid, o.encounterId);
    return r;
  }

  public void approveRefund(Long rid) {
    support.access().require("CASHIER");
    var r = support.store().refundRequests.findById(rid).orElseThrow();
    support.active(r.encounterId);
    check(r.status.equals("PENDING"), "Đã xử lý yêu cầu");
    var o = support.store().clinicalOrders.locked(r.orderId).orElseThrow();
    check(
      !o.refunded && o.status.equals("ORDERED"),
      "DV đã thực hiện hoặc đã hoàn"
    );
    o.refunded = true;
    o.status = "CANCELLED";
    r.status = "APPROVED";
    receipt(
      support.encounter(r.encounterId),
      "SERVICE_REFUND",
      -r.amount,
      "CASH",
      r.reason
    );
    support.audit("Duyệt hoàn " + rid, r.encounterId);
  }
}
