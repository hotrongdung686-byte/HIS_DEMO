package vn.his;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import vn.his.billing.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@SpringBootTest(
  properties = {
    "VNPAY_TMN_CODE=TEST0001",
    "VNPAY_HASH_SECRET=test-vnpay-secret",
    "MOMO_PARTNER_CODE=TESTMOMO",
    "MOMO_ACCESS_KEY=test-access",
    "MOMO_SECRET_KEY=test-momo-secret",
  }
)
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Transactional
@WithMockUser(username = "payment-test", roles = "ADMIN")
class OnlinePaymentTest {

  @Autowired
  Workflow w;

  @Autowired
  PaymentTransactions transactions;

  @Autowired
  GatewayClient gateway;

  @Autowired
  OnlinePaymentRepository payments;

  @Autowired
  MockMvc mvc;

  @Autowired
  ObjectMapper json;

  Encounter fresh() {
    var patient = new Patient();
    patient.name = "PAYMENT TEST";
    patient.birthYear = 1990;
    w.store().patients.save(patient);
    return w.register(patient.id, "SELF", 0, "Nội", false);
  }

  OnlinePaymentController.Start input(String provider) {
    return new OnlinePaymentController.Start(
      provider,
      0,
      0,
      0,
      "",
      UUID.randomUUID().toString()
    );
  }

  OnlinePayment reserve(Encounter e, String provider) {
    var p = transactions.prepare(e.id, input(provider)).payment();
    transactions.created(
      p.id,
      new GatewayClient.Created(
        provider.equals("VNPAY")
          ? "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"
          : "https://test-payment.momo.vn/v2/gateway/pay",
        "0",
        "Chờ thanh toán",
        false
      )
    );
    return p;
  }

  Map<String, String> vnpay(OnlinePayment p, long amount, String txn) {
    var data = new TreeMap<String, String>();
    data.put("vnp_TmnCode", "TEST0001");
    data.put("vnp_TxnRef", p.id);
    data.put("vnp_Amount", Long.toString(amount * 100));
    data.put("vnp_ResponseCode", "00");
    data.put("vnp_TransactionStatus", "00");
    data.put("vnp_TransactionNo", txn);
    data.put("vnp_OrderInfo", "Thanh toan HIS " + p.id);
    data.put(
      "vnp_SecureHash",
      GatewayClient.hmac(
        "HmacSHA512",
        "test-vnpay-secret",
        GatewayClient.canonicalVnpay(data)
      )
    );
    return data;
  }

  @Test
  void serverCalculatesAmountAndSignsSandboxUrl() {
    var e = fresh();
    w.deposit(e.id, 20000, "CASH");
    var input = input("VNPAY");
    var p = transactions.prepare(e.id, input).payment();
    assertEquals(80000, p.amount);
    var created = gateway.create(p, "127.0.0.1");
    assertTrue(created.url().startsWith("https://sandbox.vnpayment.vn/"));
    assertTrue(created.url().contains("vnp_Amount=8000000"));
    assertFalse(created.url().contains("test-vnpay-secret"));
    assertEquals(p.id, transactions.prepare(e.id, input).payment().id);
    assertFalse(transactions.prepare(e.id, input).launch());
  }

  @Test
  void tamperedSignatureAndSignedWrongAmountDoNotCreateReceipt() {
    var e = fresh();
    var p = reserve(e, "VNPAY");
    var bad = vnpay(p, p.amount, "111");
    bad.put("vnp_Amount", "1");
    assertThrows(IllegalArgumentException.class, () -> gateway.vnpayIpn(bad));
    assertThrows(IllegalArgumentException.class, () ->
      transactions.apply(gateway.vnpayIpn(vnpay(p, p.amount + 1, "111")))
    );
    assertNull(w.orders(e.id).getFirst().receiptId);
  }

  @Test
  void verifiedIpnIsIdempotentAndDoesNotChargeNewOrders() {
    var e = fresh();
    var p = reserve(e, "VNPAY");
    var additional = w.order(e.id, "CBC");
    var verified = gateway.vnpayIpn(vnpay(p, p.amount, "222"));
    var first = transactions.apply(verified);
    var second = transactions.apply(verified);
    assertEquals("SUCCEEDED", first.status());
    assertEquals(first.receiptId(), second.receiptId());
    assertNull(additional.receiptId);
    assertEquals(
      "VNPAY",
      w.store().receipts.findById(first.receiptId()).orElseThrow().method
    );
    assertEquals(
      1,
      w
        .store()
        .receipts.findAll()
        .stream()
        .filter(r -> r.encounterId.equals(e.id) && r.type.equals("PAYMENT"))
        .count()
    );
  }

  @Test
  void pendingPaymentLocksCashAndDeposits() {
    var e = fresh();
    reserve(e, "VNPAY");
    assertThrows(IllegalArgumentException.class, () ->
      w.pay(e.id, 0, 0, 0, "", "CASH")
    );
    assertThrows(IllegalArgumentException.class, () ->
      w.deposit(e.id, 10000, "CASH")
    );
    assertThrows(IllegalArgumentException.class, () ->
      w.returnDeposit(e.id, "Test")
    );
  }

  @Test
  void cannotFakeGatewayPaymentThroughCashApi() {
    var e = fresh();
    assertThrows(IllegalArgumentException.class, () ->
      w.pay(e.id, 0, 0, 0, "", "MOMO")
    );
    assertThrows(IllegalArgumentException.class, () ->
      w.deposit(e.id, 10000, "VNPAY")
    );
  }

  @Test
  void changedSnapshotIsFlaggedForReconciliation() {
    var e = fresh();
    var p = reserve(e, "VNPAY");
    w.orders(e.id).getFirst().price += 100;
    var result = transactions.apply(
      gateway.vnpayIpn(vnpay(p, p.amount, "333"))
    );
    assertEquals("REVIEW", result.status());
    assertNull(result.receiptId());
  }

  @Test
  void momoSignatureIsRequiredAndVerified() {
    var e = fresh();
    var p = reserve(e, "MOMO");
    Map<String, Object> data = new TreeMap<>();
    data.put("accessKey", "test-access");
    data.put("amount", p.amount);
    data.put("extraData", "");
    data.put("message", "Successful");
    data.put("orderId", p.id);
    data.put("orderInfo", "Thanh toan HIS " + p.id);
    data.put("orderType", "momo_wallet");
    data.put("partnerCode", "TESTMOMO");
    data.put("payType", "qr");
    data.put("requestId", p.id);
    data.put("responseTime", 123456789L);
    data.put("resultCode", 0);
    data.put("transId", 444L);
    String signed = data
      .entrySet()
      .stream()
      .map(entry -> entry.getKey() + "=" + entry.getValue())
      .collect(java.util.stream.Collectors.joining("&"));
    data.remove("accessKey");
    assertThrows(IllegalArgumentException.class, () -> gateway.momoIpn(data));
    data.put(
      "signature",
      GatewayClient.hmac("HmacSHA256", "test-momo-secret", signed)
    );
    assertEquals(
      "SUCCEEDED",
      transactions.apply(gateway.momoIpn(data)).status()
    );
    assertEquals(
      "SUCCEEDED",
      transactions.apply(gateway.momoIpn(data)).status()
    );
  }

  @Test
  void providerFailureUnlocksCashWithoutAPaidReceipt() {
    var e = fresh();
    var p = reserve(e, "MOMO");
    var failed = transactions.apply(
      new GatewayClient.Result("MOMO", p.id, p.amount, "0", "1006", false, true)
    );
    assertEquals("FAILED", failed.status());
    assertNull(failed.receiptId());
    assertNotNull(w.pay(e.id, 0, 0, 0, "", "CASH"));
  }

  @Test
  void duplicateProviderTransactionIsNotCreditedTwice() {
    var e = fresh();
    var p = reserve(e, "VNPAY");
    transactions.apply(gateway.vnpayIpn(vnpay(p, p.amount, "555")));
    var other = reserve(fresh(), "VNPAY");
    assertEquals(
      "REVIEW",
      transactions
        .apply(gateway.vnpayIpn(vnpay(other, other.amount, "555")))
        .status()
    );
  }

  @Test
  void publicIpnRejectsForgeryAndPrivateEndpointsEnforceRoles()
    throws Exception {
    mvc
      .perform(
        get("/api/payments/callbacks/vnpay")
          .with(anonymous())
          .param("vnp_SecureHash", "fake")
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.RspCode").value("97"));
    mvc
      .perform(
        post("/api/payments/callbacks/momo")
          .with(anonymous())
          .contentType("application/json")
          .content("{}")
      )
      .andExpect(status().isBadRequest());
    mvc
      .perform(get("/api/payments/config").with(user("doctor").roles("DOCTOR")))
      .andExpect(status().isForbidden());
    mvc
      .perform(
        get("/api/payments/config").with(user("patient").roles("PATIENT"))
      )
      .andExpect(status().isForbidden());
    mvc
      .perform(get("/api/payments/config"))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.vnpay").value(true))
      .andExpect(
        content().string(
          org.hamcrest.Matchers.not(
            org.hamcrest.Matchers.containsString("secret")
          )
        )
      );
  }

  @Test
  void publicValidIpnCreatesOnlyOneReceipt() throws Exception {
    var p = reserve(fresh(), "VNPAY");
    var request = get("/api/payments/callbacks/vnpay").with(anonymous());
    vnpay(p, p.amount, "666").forEach(request::param);
    mvc
      .perform(request)
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.RspCode").value("00"));
    assertEquals("SUCCEEDED", payments.findById(p.id).orElseThrow().status);
  }
}
