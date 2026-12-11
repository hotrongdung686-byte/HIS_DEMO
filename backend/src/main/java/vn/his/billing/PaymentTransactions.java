package vn.his.billing;

import static vn.his.shared.Workflow.check;

import jakarta.persistence.EntityManager;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.*;
import vn.his.shared.model.*;

@Service
@Transactional
public class PaymentTransactions {

  private final EncounterSupport support;
  private final BillingService billing;
  private final OnlinePaymentRepository payments;
  private final EntityManager em;

  public PaymentTransactions(
    EncounterSupport support,
    BillingService billing,
    OnlinePaymentRepository payments,
    EntityManager em
  ) {
    this.support = support;
    this.billing = billing;
    this.payments = payments;
    this.em = em;
  }

  public record Reservation(OnlinePayment payment, boolean launch) {}

  public record View(
    String id,
    Long encounterId,
    String provider,
    String status,
    long amount,
    String paymentUrl,
    String resultCode,
    String message,
    Long receiptId,
    String providerTransactionId,
    Instant createdAt,
    Instant expiresAt
  ) {
    public static View of(OnlinePayment p) {
      return new View(
        p.id,
        p.encounterId,
        p.provider,
        p.status,
        p.amount,
        p.paymentUrl,
        p.resultCode,
        p.message,
        p.receiptId,
        p.providerTransactionId,
        p.createdAt,
        p.expiresAt
      );
    }
  }

  public static String fingerprint(List<ClinicalOrder> orders) {
    String raw = orders
      .stream()
      .sorted(Comparator.comparing(o -> o.id))
      .map(o -> o.id + ":" + o.price + ":" + o.insuranceAmount)
      .collect(Collectors.joining("|"));
    try {
      return HexFormat.of().formatHex(
        MessageDigest.getInstance("SHA-256").digest(
          raw.getBytes(StandardCharsets.UTF_8)
        )
      );
    } catch (Exception ex) {
      throw new IllegalStateException(ex);
    }
  }

  public Reservation prepare(Long id, OnlinePaymentController.Start i) {
    support.access().require("CASHIER");
    var e = support.active(id);
    var previous = payments.findByRequestKey(i.requestKey());
    if (previous.isPresent()) {
      var p = previous.get();
      check(
        p.encounterId.equals(id) && matches(p, i),
        "Mã yêu cầu đã dùng cho giao dịch khác"
      );
      return new Reservation(p, false);
    }
    var existing = payments
      .findByEncounterIdOrderByCreatedAtDesc(id)
      .stream()
      .filter(p -> Set.of("CREATING", "PENDING", "REVIEW").contains(p.status))
      .findFirst();
    if (existing.isPresent()) {
      var p = existing.get();
      check(
        matches(p, i),
        "Đợt khám đang có giao dịch chờ xác minh. Kiểm tra kết quả trước khi tạo giao dịch khác."
      );
      return new Reservation(p, false);
    }
    var list = support
      .orders(id)
      .stream()
      .filter(o -> o.receiptId == null && !"CANCELLED".equals(o.status))
      .toList();
    check(!list.isEmpty(), "Không có dịch vụ chờ thu");
    check(
      i.sponsor() == 0 || (i.source() != null && !i.source().isBlank()),
      "Nhập nguồn tài trợ"
    );
    long base = list
      .stream()
      .mapToLong(o -> o.price - o.insuranceAmount)
      .sum();
    long net =
      base -
      (base * i.discountPercent()) / 100 -
      i.sponsor() -
      i.otherSupport();
    check(net >= 0, "Hỗ trợ vượt phần người bệnh phải trả");
    long amount = net - e.depositBalance;
    check(
      amount >= 10000 && amount <= 50000000,
      "Thanh toán trực tuyến hỗ trợ từ 10.000đ đến 50.000.000đ sau đối trừ tạm ứng. Dùng tiền mặt cho trường hợp còn lại."
    );
    var p = new OnlinePayment();
    p.id = "HIS" + UUID.randomUUID().toString().replace("-", "");
    p.requestKey = i.requestKey();
    p.encounterId = id;
    p.provider = i.provider();
    p.amount = amount;
    p.discountPercent = i.discountPercent();
    p.sponsor = i.sponsor();
    p.otherSupport = i.otherSupport();
    p.source = i.source();
    p.depositBalance = e.depositBalance;
    p.orderIds = list
      .stream()
      .map(o -> o.id.toString())
      .collect(Collectors.joining(","));
    p.fingerprint = fingerprint(list);
    p.createdBy = support.access().actor();
    p.message = "Đang khởi tạo giao dịch";
    payments.saveAndFlush(p);
    support.audit("Tạo giao dịch " + p.provider + " " + p.id, id);
    return new Reservation(p, true);
  }

  private boolean matches(OnlinePayment p, OnlinePaymentController.Start i) {
    return (
      p.provider.equals(i.provider()) &&
      p.discountPercent == i.discountPercent() &&
      p.sponsor == i.sponsor() &&
      p.otherSupport == i.otherSupport() &&
      Objects.equals(
        Objects.toString(p.source, ""),
        Objects.toString(i.source(), "")
      )
    );
  }

  private OnlinePayment locked(String id) {
    var p = payments.findById(id).orElseThrow();
    support.encounter(p.encounterId);
    em.flush();
    em.refresh(p);
    return p;
  }

  public View created(String id, GatewayClient.Created result) {
    var p = locked(id);
    if (!p.status.equals("CREATING")) return View.of(p);
    p.status = result.rejected() ? "FAILED" : "PENDING";
    p.paymentUrl = result.url();
    p.resultCode = result.code();
    p.message = result.message();
    p.updatedAt = Instant.now();
    support.audit(
      "Cổng " + p.provider + " / " + p.status + " / " + p.id,
      p.encounterId
    );
    return View.of(p);
  }

  public View uncertain(String id) {
    var p = locked(id);
    if (p.status.equals("CREATING")) {
      p.status = "PENDING";
      p.message =
        "Chưa nhận được kết quả khởi tạo. Cần kiểm tra với cổng trước khi thu lại.";
      p.updatedAt = Instant.now();
    }
    return View.of(p);
  }

  public List<View> list(Long id) {
    support.access().require("CASHIER");
    return payments
      .findByEncounterIdOrderByCreatedAtDesc(id)
      .stream()
      .map(View::of)
      .toList();
  }

  public View get(String id) {
    support.access().require("CASHIER");
    return View.of(payments.findById(id).orElseThrow());
  }

  public OnlinePayment claimQuery(String id) {
    support.access().require("CASHIER");
    var p = locked(id);
    check(
      !p.status.equals("CREATING") ||
        p.createdAt.isBefore(Instant.now().minusSeconds(60)),
      "Giao dịch đang được khởi tạo. Vui lòng chờ."
    );
    if (p.status.equals("CREATING")) p.status = "PENDING";
    check(
      p.lastCheckedAt == null ||
        p.lastCheckedAt.isBefore(Instant.now().minusSeconds(5)),
      "Vui lòng đợi vài giây trước khi kiểm tra lại"
    );
    p.lastCheckedAt = Instant.now();
    return p;
  }

  public View queryError(String id) {
    var p = locked(id);
    if (!Set.of("SUCCEEDED", "FAILED", "REVIEW").contains(p.status)) p.message =
      "Chưa xác minh được kết quả từ cổng. Không thu lại trước khi có kết quả cuối cùng.";
    return View.of(p);
  }

  public View apply(GatewayClient.Result result) {
    var p = locked(result.id());
    check(p.provider.equals(result.provider()), "Sai cổng thanh toán");
    check(p.amount == result.amount(), "Số tiền không khớp giao dịch");
    if (
      p.status.equals("SUCCEEDED") || p.status.equals("REVIEW")
    ) return View.of(p);
    p.resultCode = result.code();
    p.updatedAt = Instant.now();
    if (result.success()) {
      check(
        !result.transactionId().isBlank() &&
          !result.transactionId().equals("0"),
        "Thiếu mã giao dịch cổng thanh toán"
      );
      p.providerTransactionId = result.transactionId();
      var e = support.encounter(p.encounterId);
      var ids = Arrays.stream(p.orderIds.split(","))
        .map(Long::valueOf)
        .collect(Collectors.toSet());
      var selected = support
        .orders(e.id)
        .stream()
        .filter(o -> ids.contains(o.id))
        .toList();
      boolean valid =
        !e.closed &&
        e.depositBalance == p.depositBalance &&
        selected.size() == ids.size() &&
        selected
          .stream()
          .allMatch(
            o -> o.receiptId == null && !"CANCELLED".equals(o.status)
          ) &&
        fingerprint(selected).equals(p.fingerprint);
      long base = selected
        .stream()
        .mapToLong(o -> o.price - o.insuranceAmount)
        .sum();
      valid =
        valid &&
        base -
          (base * p.discountPercent) / 100 -
          p.sponsor -
          p.otherSupport -
          p.depositBalance ==
          p.amount;
      boolean duplicate =
        payments.existsByProviderAndProviderTransactionIdAndIdNot(
          p.provider,
          result.transactionId(),
          p.id
        );
      if (!valid || duplicate) {
        p.status = "REVIEW";
        p.message =
          "Cổng báo đã thanh toán nhưng dữ liệu đối chiếu không khớp. Cần đối soát, không thu thêm.";
        support.audit("Cần đối soát thanh toán " + p.id, e.id);
        return View.of(p);
      }
      var receipt = billing.settlePayment(
        e,
        selected,
        p.discountPercent,
        p.sponsor,
        p.otherSupport,
        p.source,
        p.provider
      );
      receipt.reason =
        "Giao dịch " +
        p.provider +
        " / " +
        p.id +
        " / " +
        result.transactionId();
      p.receiptId = receipt.id;
      p.status = "SUCCEEDED";
      p.message = "Đã xác minh thanh toán và lập phiếu thu #" + receipt.id;
      support.audit("Xác minh " + p.provider + " thành công / " + p.id, e.id);
    } else if (result.terminal()) {
      p.status = "FAILED";
      p.message =
        "Cổng thanh toán xác nhận giao dịch không thành công (mã " +
        result.code() +
        ").";
      support.audit("Thanh toán không thành công / " + p.id, p.encounterId);
    } else if (!p.status.equals("FAILED")) {
      p.status = "PENDING";
      p.message =
        "Cổng chưa xác nhận thanh toán thành công. Vui lòng kiểm tra lại.";
    }
    return View.of(p);
  }
}
