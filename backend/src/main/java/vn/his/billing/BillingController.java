package vn.his.billing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@RestController
@RequestMapping("/api")
public class BillingController {

  private final Workflow w;

  public BillingController(Workflow w) {
    this.w = w;
  }

  public record Deposit(
    @Min(1) @Max(1000000000) long amount,
    @NotBlank String method
  ) {}

  public record Payment(
    @Min(0) @Max(100) int discountPercent,
    @Min(0) @Max(1000000000) long sponsor,
    @Min(0) @Max(1000000000) long otherSupport,
    String source,
    @NotBlank String method
  ) {}

  @PostMapping("/encounters/{id}/deposits")
  public void deposit(@PathVariable Long id, @Valid @RequestBody Deposit i) {
    w.deposit(id, i.amount, i.method);
  }

  @PostMapping("/encounters/{id}/deposit-refund")
  public void refundDeposit(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    w.returnDeposit(id, i.get("reason"));
  }

  @PostMapping("/encounters/{id}/payments")
  public Receipt pay(@PathVariable Long id, @Valid @RequestBody Payment i) {
    return w.pay(
      id,
      i.discountPercent,
      i.sponsor,
      i.otherSupport,
      i.source,
      i.method
    );
  }

  @PostMapping("/orders/{id}/refunds")
  public RefundRequest request(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    return w.refund(id, i.get("reason"));
  }

  @PostMapping("/refunds/{id}/approve")
  public void approve(@PathVariable Long id) {
    w.approveRefund(id);
  }
}
