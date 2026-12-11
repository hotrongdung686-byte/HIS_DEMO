package vn.his.billing;

import static vn.his.shared.Workflow.check;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class OnlinePaymentController {

  private final PaymentTransactions transactions;
  private final GatewayClient gateway;
  private final PaymentConfig config;
  private final vn.his.shared.Access access;

  public OnlinePaymentController(
    PaymentTransactions transactions,
    GatewayClient gateway,
    PaymentConfig config,
    vn.his.shared.Access access
  ) {
    this.transactions = transactions;
    this.gateway = gateway;
    this.config = config;
    this.access = access;
  }

  public record Start(
    @NotBlank @Pattern(regexp = "MOMO|VNPAY") String provider,
    @Min(0) @Max(100) int discountPercent,
    @Min(0) @Max(1000000000) long sponsor,
    @Min(0) @Max(1000000000) long otherSupport,
    @Size(max = 500) String source,
    @NotBlank @Pattern(regexp = "[a-zA-Z0-9-]{16,50}") String requestKey
  ) {}

  private String ip(HttpServletRequest request) {
    String ip = request.getRemoteAddr();
    return ip == null || ip.equals("0:0:0:0:0:0:0:1") || ip.equals("::1")
      ? "127.0.0.1"
      : ip;
  }

  @GetMapping("/payments/config")
  public Map<String, Object> configuration() {
    access.require("CASHIER");
    return config.publicStatus();
  }

  @PostMapping("/encounters/{id}/online-payments")
  public PaymentTransactions.View start(
    @PathVariable Long id,
    @Valid @RequestBody Start input,
    HttpServletRequest request
  ) {
    access.require("CASHIER");
    check(config.configured(input.provider()), "Chưa cấu hình cổng thanh toán");
    var reserved = transactions.prepare(id, input);
    if (!reserved.launch()) return PaymentTransactions.View.of(
      reserved.payment()
    );
    try {
      return transactions.created(
        reserved.payment().id,
        gateway.create(reserved.payment(), ip(request))
      );
    } catch (IllegalArgumentException ex) {
      return transactions.uncertain(reserved.payment().id);
    }
  }

  @GetMapping("/encounters/{id}/online-payments")
  public List<PaymentTransactions.View> list(@PathVariable Long id) {
    access.require("CASHIER");
    return transactions.list(id);
  }

  @GetMapping("/payments/{id}")
  public PaymentTransactions.View get(@PathVariable String id) {
    access.require("CASHIER");
    return transactions.get(id);
  }

  @PostMapping("/payments/{id}/refresh")
  public PaymentTransactions.View refresh(
    @PathVariable String id,
    HttpServletRequest request
  ) {
    access.require("CASHIER");
    var p = transactions.claimQuery(id);
    if (
      Set.of("SUCCEEDED", "FAILED", "REVIEW").contains(p.status)
    ) return PaymentTransactions.View.of(p);
    try {
      return transactions.apply(gateway.query(p, ip(request)));
    } catch (IllegalArgumentException ex) {
      return transactions.queryError(id);
    }
  }

  @GetMapping("/payments/callbacks/vnpay")
  public Map<String, String> vnpay(@RequestParam Map<String, String> data) {
    GatewayClient.Result result;
    try {
      result = gateway.vnpayIpn(data);
    } catch (IllegalArgumentException ex) {
      return Map.of("RspCode", "97", "Message", "Invalid signature or payload");
    }
    try {
      var view = transactions.apply(result);
      return Map.of(
        "RspCode",
        "00",
        "Message",
        view.status().equals("REVIEW")
          ? "Received for reconciliation"
          : "Confirm Success"
      );
    } catch (NoSuchElementException ex) {
      return Map.of("RspCode", "01", "Message", "Order not found");
    } catch (IllegalArgumentException ex) {
      return Map.of(
        "RspCode",
        "04",
        "Message",
        "Invalid amount or transaction"
      );
    }
  }

  @PostMapping("/payments/callbacks/momo")
  public ResponseEntity<Void> momo(@RequestBody Map<String, Object> data) {
    try {
      transactions.apply(gateway.momoIpn(data));
      return ResponseEntity.noContent().build();
    } catch (IllegalArgumentException | NoSuchElementException ex) {
      return ResponseEntity.badRequest().build();
    }
  }
}
