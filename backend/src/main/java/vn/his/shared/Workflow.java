package vn.his.shared;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.model.*;

@Service
@Transactional
public class Workflow {

  public final Store s;
  public final Access access;
  private final LiveEvents live;
  private final vn.his.shared.repo.CareTaskRepository care;
  private final vn.his.billing.OnlinePaymentRepository onlinePayments;

  public Workflow(
    Store s,
    Access access,
    LiveEvents live,
    vn.his.shared.repo.CareTaskRepository care,
    vn.his.billing.OnlinePaymentRepository onlinePayments
  ) {
    this.care = care;
    this.onlinePayments = onlinePayments;
    this.s = s;
    this.access = access;
    this.live = live;
  }

  public Store store() {
    return s;
  }

  public Access access() {
    return access;
  }

  public static void check(boolean ok, String msg) {
    if (!ok) throw new IllegalArgumentException(msg);
  }

  public Encounter encounter(Long id) {
    return s.encounters
      .locked(id)
      .orElseThrow(() ->
        new IllegalArgumentException("Không tìm thấy đợt khám")
      );
  }

  public Encounter active(Long id) {
    var e = encounter(id);
    check(!e.closed, "Đợt khám đã kết thúc");
    return e;
  }

  public List<ClinicalOrder> orders(Long id) {
    return s.clinicalOrders.findByEncounterId(id);
  }

  public void audit(String action, Long id) {
    var a = new AuditEntry();
    a.actor = access.actor();
    a.action = action;
    a.encounterId = id;
    s.auditEntrys.save(a);
    live.changedAfterCommit();
  }

  public void event(String type, Long id, String payload) {
    var e = new IntegrationEvent();
    e.eventType = type;
    e.encounterId = id;
    e.payload = payload;
    s.integrationEvents.save(e);
  }

  public Map<String, Object> state() {
    return Map.ofEntries(
      Map.entry("patients", s.patients.findAll()),
      Map.entry("encounters", s.encounters.findAll()),
      Map.entry("orders", s.clinicalOrders.findAll()),
      Map.entry("receipts", s.receipts.findAll()),
      Map.entry("refunds", s.refundRequests.findAll()),
      Map.entry("prescriptions", s.prescriptions.findAll()),
      Map.entry("stock", s.stockItems.findAll()),
      Map.entry("transfers", s.stockTransfers.findAll()),
      Map.entry("appointments", s.appointments.findAll()),
      Map.entry("audit", s.auditEntrys.findTop100ByOrderByIdDesc()),
      Map.entry("events", s.integrationEvents.findTop100ByOrderByIdDesc())
    );
  }

  public long benefit(Encounter e, long price, long covered) {
    return vn.his.insurance.DemoInsurancePolicy.covered(
      e.payer,
      e.insurancePercent,
      price,
      covered
    );
  }

  public ClinicalOrder order(Long encounterId, String code) {
    var e = active(encounterId);
    var svc = Catalog.service(code)
      .orElseThrow(() -> new IllegalArgumentException("Mã dịch vụ không hợp lệ"));
    var o = new ClinicalOrder();
    o.encounterId = e.id;
    o.name = svc.name();
    o.kind = svc.kind();
    o.price = svc.price();
    o.insurancePrice = svc.covered();
    o.insuranceAmount = benefit(e, svc.price(), svc.covered());
    s.clinicalOrders.save(o);
    audit("Chỉ định " + svc.name(), e.id);
    return o;
  }

  public Encounter register(
    Long pid,
    String payer,
    int percent,
    String room,
    boolean priority
  ) {
    access.require("RECEPTION");
    var p = s.patients
      .locked(pid)
      .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy NB"));
    check(
      !s.encounters.existsByPatientIdAndClosedFalse(pid),
      "NB đang có đợt khám chưa kết thúc"
    );
    check(List.of("SELF", "BHYT").contains(payer), "Đối tượng không hợp lệ");
    if ("BHYT".equals(payer)) {
      var printedPercent=vn.his.insurance.CardBenefit.legacyPercent(p.insuranceNumber);
      if(printedPercent!=null)percent=printedPercent;
      check(
        List.of(80, 95, 100).contains(percent),
        "Mức hưởng demo: 80,95,100"
      );
      check(
        p.insuranceNumber != null && !p.insuranceNumber.isBlank(),
        "Cần thông tin thẻ BHYT"
      );
      check(
        p.insuranceUntil != null &&
          !java.time.LocalDate.parse(p.insuranceUntil).isBefore(
            java.time.LocalDate.now()
          ),
        "Thẻ BHYT hết hạn hoặc thiếu hạn thẻ"
      );
    }
    var e = new Encounter();
    e.patientId = pid;
    e.patientName = p.name;
    e.payer = payer;
    e.insurancePercent = "BHYT".equals(payer) ? percent : 0;
    e.room = room;
    e.priority = priority;
    e.cardHeld = "BHYT".equals(payer);
    s.encounters.save(e);
    order(e.id, "EXAM");
    audit("Tiếp nhận / lấy số khám", e.id);
    return e;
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
    s.receipts.save(r);
    return r;
  }

  public void deposit(Long id, long amount, String method) {
    access.require("CASHIER");
    var e = active(id);
    assertNoOnlinePayment(id);
    check(Set.of("CASH","BANK").contains(method),"Phương thức thu trực tiếp không hợp lệ");
    check(amount > 0 && amount <= 1000000000L, "Số tiền không hợp lệ");
    e.depositBalance = Math.addExact(e.depositBalance, amount);
    receipt(e, "DEPOSIT", amount, method, "");
    audit("Thu tạm ứng " + amount, id);
  }

  public void returnDeposit(Long id, String reason) {
    access.require("CASHIER");
    var e = active(id);
    assertNoOnlinePayment(id);
    check(e.depositBalance > 0, "Không có số dư");
    check(reason != null && !reason.isBlank(), "Nhập lý do");
    receipt(e, "DEPOSIT_REFUND", -e.depositBalance, "CASH", reason);
    e.depositBalance = 0;
    audit("Hoàn tạm ứng", id);
  }

  public Receipt pay(
    Long id,
    int percent,
    long sponsor,
    long other,
    String source,
    String method
  ) {
    access.require("CASHIER");
    var e = active(id);
    assertNoOnlinePayment(id);
    check(Set.of("CASH","BANK").contains(method),"MoMo/VNPay phải được xác minh qua cổng thanh toán");
    var list = orders(id).stream().filter(o -> o.receiptId == null && !o.status.equals("CANCELLED")).toList();
    return settlePayment(e,list,percent,sponsor,other,source,method);
  }

  public void assertNoOnlinePayment(Long id) {
    check(!onlinePayments.existsByEncounterIdAndStatusIn(id,Set.of("CREATING","PENDING","REVIEW")),"Đang có giao dịch trực tuyến chờ xác minh/đối soát. Kiểm tra kết quả trước khi thu hoặc thay đổi số dư.");
  }

  // Only invoked after cashier authorization or verified server-to-server payment.
  public Receipt settlePayment(Encounter e,List<ClinicalOrder> list,int percent,long sponsor,long other,String source,String method) {
    Long id=e.id;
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
    audit("Thanh toán " + r.id, id);
    return r;
  }

  public RefundRequest refund(Long oid, String reason) {
    access.require("CASHIER");
    var o = s.clinicalOrders.locked(oid).orElseThrow();
    active(o.encounterId);
    check(
      o.receiptId != null && !o.refunded && o.status.equals("ORDERED"),
      "Chỉ hoàn DV đã thu và chưa thực hiện"
    );
    check(reason != null && !reason.isBlank(), "Nhập lý do");
    check(
      s.refundRequests
        .findAll()
        .stream()
        .noneMatch(r -> r.orderId.equals(oid) && r.status.equals("PENDING")),
      "Đã có yêu cầu hoàn"
    );
    var r = new RefundRequest();
    r.encounterId = o.encounterId;
    r.orderId = oid;
    r.amount = o.patientPaid;
    r.reason = reason;
    s.refundRequests.save(r);
    audit("Yêu cầu hoàn " + oid, o.encounterId);
    return r;
  }

  public void approveRefund(Long rid) {
    access.require("CASHIER");
    var r = s.refundRequests.findById(rid).orElseThrow();
    active(r.encounterId);
    check(r.status.equals("PENDING"), "Đã xử lý yêu cầu");
    var o = s.clinicalOrders.locked(r.orderId).orElseThrow();
    check(
      !o.refunded && o.status.equals("ORDERED"),
      "DV đã thực hiện hoặc đã hoàn"
    );
    o.refunded = true;
    o.status = "CANCELLED";
    r.status = "APPROVED";
    receipt(
      encounter(r.encounterId),
      "SERVICE_REFUND",
      -r.amount,
      "CASH",
      r.reason
    );
    audit("Duyệt hoàn " + rid, r.encounterId);
  }

  public void advance(Long oid, String result) {
    access.require("TECHNICIAN", "DOCTOR");
    var o = s.clinicalOrders.locked(oid).orElseThrow();
    var e = active(o.encounterId);
    check(!o.kind.equals("EXAM"), "Hoàn tất khám tại bệnh án");
    check(
      s.refundRequests
        .findAll()
        .stream()
        .noneMatch(r -> r.orderId.equals(oid) && r.status.equals("PENDING")),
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
        event("RESULT_READY", e.id, "{\"orderId\":" + o.id + "}");
      }
      default -> throw new IllegalArgumentException("Trạng thái không hợp lệ");
    }
    audit("Xử lý CLS " + oid + " / " + o.status, e.id);
  }

  public void prescribe(Long id, int qty, String instruction) {
    prescribe(id, "DEMO-A", qty, instruction);
  }

  public void prescribe(Long id, String drugCode, int qty, String instruction) {
    access.require("DOCTOR");
    active(id);
    check(
      qty > 0 && qty <= 1000 && instruction != null && !instruction.isBlank(),
      "Đơn không hợp lệ"
    );
    String code = (drugCode == null || drugCode.isBlank()) ? "DEMO-A" : drugCode.trim();
    var def = Catalog.stock(code)
      .orElseThrow(() -> new IllegalArgumentException("Mã thuốc / vật tư không hợp lệ"));
    var r = new Prescription();
    r.encounterId = id;
    r.drugCode = def.code();
    r.name = def.name();
    r.quantity = qty;
    r.instruction = instruction.trim();
    s.prescriptions.save(r);
    audit("Kê đơn " + def.name() + " (" + qty + " " + def.unit() + ")", id);
  }

  public void dispense(Long rid) {
    access.require("PHARMACIST");
    var r = s.prescriptions.locked(rid).orElseThrow();
    var e = active(r.encounterId);
    check(r.status.equals("PENDING"), "Đã cấp đơn");
    check(
      e.bed != null ||
        orders(r.encounterId)
          .stream()
          .noneMatch(o -> o.receiptId == null && !o.status.equals("CANCELLED")),
      "Cần thanh toán chi phí trước cấp thuốc"
    );
    var stock = s.stockItems
      .lockedByCodeAndWarehouse(r.drugCode, "PHARMACY")
      .stream()
      .findFirst()
      .orElseThrow();
    check(stock.quantity >= r.quantity, "Không đủ tồn");
    stock.quantity -= r.quantity;
    r.status = "DISPENSED";
    audit("Cấp đơn " + rid, r.encounterId);
  }

  public int cancelUnpaidOrders(Long encounterId, String reason) {
    access.require("DOCTOR");
    var e = active(encounterId);
    assertNoOnlinePayment(encounterId);
    check(reason != null && !reason.isBlank(), "Nhập lý do hủy chỉ định");
    var pending = orders(encounterId)
      .stream()
      .filter(o -> o.receiptId == null && o.status.equals("ORDERED"))
      .toList();
    check(!pending.isEmpty(), "Không có chỉ định chưa thu để hủy");
    for (var o : pending) {
      var lockedOrder = s.clinicalOrders.locked(o.id).orElseThrow();
      check(
        lockedOrder.receiptId == null && lockedOrder.status.equals("ORDERED"),
        "Dịch vụ đã thay đổi trạng thái"
      );
      lockedOrder.status = "CANCELLED";
    }
    audit("Hủy " + pending.size() + " chỉ định chưa thu: " + reason.trim(), e.id);
    return pending.size();
  }

  public void close(Long id, String outcome) {
    access.require("DOCTOR");
    var e = active(id);
    assertNoOnlinePayment(id);
    check(
      !Set.of("ADMISSION_ORDERED", "ADMISSION_READY").contains(e.status),
      "NB đang có chỉ định nhập viện chưa hoàn tất; cập nhật hướng xử trí trước khi kết thúc"
    );
    check(
      orders(id)
        .stream()
        .allMatch(
          o ->
            o.status.equals("CANCELLED") ||
            (o.receiptId != null && o.status.equals("COMPLETED"))
        ),
      "Còn dịch vụ chưa hoàn tất/thanh toán"
    );
    check(e.depositBalance == 0, "Còn số dư tạm ứng");
    check(
      s.prescriptions
        .findAll()
        .stream()
        .noneMatch(r -> r.encounterId.equals(id) && r.status.equals("PENDING")),
      "Còn đơn chưa cấp"
    );
    check(
      s.refundRequests
        .findAll()
        .stream()
        .noneMatch(r -> r.encounterId.equals(id) && r.status.equals("PENDING")),
      "Còn yêu cầu hoàn"
    );
    check(!e.cardHeld, "Cần trả thẻ BHYT");
    check(
      care
        .findAll()
        .stream()
        .noneMatch(
          t -> t.encounterId.equals(id) && !t.status.equals("COMPLETED")
        ),
      "Còn phiếu chăm sóc/hỗ trợ chưa hoàn tất"
    );
    e.closed = true;
    e.outcome = outcome;
    e.status = "CLOSED";
    e.bed = null;
    audit("Kết thúc đợt / " + outcome, id);
    event("ENCOUNTER_CLOSED", id, "{}");
  }
}
