package vn.his;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.*;
import vn.his.shared.model.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
@WithMockUser(username = "test", roles = "ADMIN")
class WorkflowTest {

  @Autowired
  Workflow w;

  Encounter fresh() {
    var p = new Patient();
    p.name = "Demo Test";
    p.birthYear = 1990;
    w.store().patients.save(p);
    return w.register(p.id, "SELF", 0, "Nội", false);
  }

  @Test
  void depositSettlementAndDuplicatePayment() {
    var e = fresh();
    w.order(e.id, "US");
    w.order(e.id, "CBC");
    w.deposit(e.id, 500000, "CASH");
    var r = w.pay(e.id, 0, 0, 0, "", "CASH");
    assertEquals(300000, r.depositUsed);
    assertEquals(200000, r.depositRefund);
    assertEquals(0, r.amount);
    assertEquals(0, e.depositBalance);
    assertThrows(IllegalArgumentException.class, () ->
      w.pay(e.id, 0, 0, 0, "", "CASH")
    );
  }

  @Test
  void discountAndAllocatedRefund() {
    var e = fresh();
    var o = w.order(e.id, "US");
    w.pay(e.id, 30, 0, 0, "", "CASH");
    var refund = w.refund(o.id, "Không dùng");
    assertEquals(105000, refund.amount);
    w.approveRefund(refund.id);
    assertTrue(o.refunded);
    assertThrows(IllegalArgumentException.class, () ->
      w.approveRefund(refund.id)
    );
  }

  @Test
  void insuranceAndPriceDifference() {
    var p = new Patient();
    p.name = "BHYT";
    p.birthYear = 1990;
    p.insuranceNumber = "DEMO";
    p.insuranceUntil = "2030-01-01";
    w.store().patients.save(p);
    var e = w.register(p.id, "BHYT", 80, "Nội", false);
    var r = w.pay(e.id, 0, 0, 0, "", "CASH");
    assertEquals(40000, r.insurance);
    assertEquals(60000, r.amount);
  }

  @Test
  void preventExcessSupportAndUnpaidResults() {
    var e = fresh();
    var o = w.order(e.id, "CBC");
    assertThrows(IllegalArgumentException.class, () ->
      w.pay(e.id, 30, 1000000, 0, "Fund", "CASH")
    );
    assertThrows(IllegalArgumentException.class, () -> w.advance(o.id, ""));
  }

  @Test
  void clinicalSequenceAndRefundGuard() {
    var e = fresh();
    var o = w.order(e.id, "CBC");
    w.pay(e.id, 0, 0, 0, "", "CASH");
    w.advance(o.id, "");
    assertEquals("SAMPLED", o.status);
    w.advance(o.id, "");
    assertEquals("PROCESSING", o.status);
    assertThrows(IllegalArgumentException.class, () -> w.refund(o.id, "Sai"));
    assertThrows(IllegalArgumentException.class, () -> w.advance(o.id, ""));
    w.advance(o.id, "Kết quả giả lập");
    assertEquals("COMPLETED", o.status);
  }

  @Test
  void dischargeBlocksOutstanding() {
    var e = fresh();
    assertThrows(IllegalArgumentException.class, () ->
      w.close(e.id, "Ra viện")
    );
    w.pay(e.id, 0, 0, 0, "", "CASH");
    w.orders(e.id).forEach(o -> o.status = "COMPLETED");
    w.close(e.id, "Ra viện");
    assertTrue(e.closed);
    assertThrows(IllegalArgumentException.class, () -> w.order(e.id, "CBC"));
  }

  @Test
  void cannotOpenDuplicateEncounter() {
    var e = fresh();
    assertThrows(IllegalArgumentException.class, () ->
      w.register(e.patientId, "SELF", 0, "Nội", false)
    );
  }
}
