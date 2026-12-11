package vn.his;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import vn.his.inpatient.CareController;
import vn.his.shared.Workflow;
import vn.his.shared.model.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@WithMockUser(username = "hardening", roles = "ADMIN")
class WorkflowHardeningTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  Workflow w;

  @Autowired
  CareController care;

  @Autowired
  ObjectMapper json;

  Encounter fresh(String payer) {
    var p = new Patient();
    p.name = "Hardening NB";
    p.birthYear = 1991;
    p.sex = "Nam";
    if ("BHYT".equals(payer)) {
      p.insuranceNumber = "DN4790000000001";
      p.insuranceUntil = "2030-12-31";
    }
    w.store().patients.save(p);
    return w.register(
      p.id,
      payer,
      "BHYT".equals(payer) ? 80 : 0,
      "Nội tổng hợp",
      false
    );
  }

  @Test
  void noShowCanCancelUnpaidOrdersAndCloseCleanly() throws Exception {
    var e = fresh("SELF");
    mvc
      .perform(
        put("/api/encounters/" + e.id + "/exam")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content(
            json.writeValueAsString(
              Map.of("diagnosis", "NB không tới khám", "disposition", "NO_SHOW")
            )
          )
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.status").value("NO_SHOW"));

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/close")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content("{\"outcome\":\"Vắng mặt\"}")
      )
      .andExpect(status().isBadRequest());

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/cancel-unpaid")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content("{\"reason\":\"Người bệnh không tới\"}")
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.cancelled").value(1));

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/close")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content("{\"outcome\":\"Người bệnh không tới\"}")
      )
      .andExpect(status().isOk());
    assertTrue(e.closed);
  }

  @Test
  void roomTransferGuardsInpatientAndSameRoom() throws Exception {
    var e = fresh("SELF");
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/room")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content("{\"room\":\"Nội tổng hợp\"}")
      )
      .andExpect(status().isBadRequest());

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/room")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content("{\"room\":\"Ngoại tổng hợp\"}")
      )
      .andExpect(status().isOk());
    assertEquals("Ngoại tổng hợp", e.room);

    e.bed = "Nội A-01";
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/room")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content("{\"room\":\"Nhi\"}")
      )
      .andExpect(status().isBadRequest());
  }

  @Test
  void cardReturnRequiresUnpaidSettledAndPreventsDuplicate() throws Exception {
    var e = fresh("BHYT");
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/card-return").with(
          user("cashier").roles("CASHIER")
        )
      )
      .andExpect(status().isBadRequest());

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/payments")
          .with(user("cashier").roles("CASHIER"))
          .contentType("application/json")
          .content(
            "{\"discountPercent\":0,\"sponsor\":0,\"otherSupport\":0,\"source\":\"\",\"method\":\"CASH\"}"
          )
      )
      .andExpect(status().isOk());
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/card-return").with(
          user("cashier").roles("CASHIER")
        )
      )
      .andExpect(status().isOk());
    assertFalse(e.cardHeld);

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/card-return").with(
          user("cashier").roles("CASHIER")
        )
      )
      .andExpect(status().isBadRequest());
  }

  @Test
  void checkinRejectsInvalidInsurancePercentCleanly() throws Exception {
    var e = fresh("SELF");
    var a = new Appointment();
    a.patientId = e.patientId;
    a.patientName = e.patientName;
    a.room = "Nhi";
    a.appointmentAt = "2030-01-01T08:00:00+07:00";
    a.status = "BOOKED";
    w.store().appointments.save(a);

    mvc
      .perform(
        post("/api/appointments/" + a.id + "/checkin")
          .with(user("reception").roles("RECEPTION"))
          .contentType("application/json")
          .content("{\"payer\":\"BHYT\",\"insurancePercent\":\"not-a-number\"}")
      )
      .andExpect(status().isBadRequest())
      .andExpect(jsonPath("$.message", containsString("Mức hưởng")));
  }

  @Test
  void drugReturnRestoresStockForPrescriptionDrugCode() {
    var e = fresh("SELF");
    e.bed = "Nội A-02";
    var stock = new StockItem();
    stock.code = "DEMO-A";
    stock.warehouse = "PHARMACY";
    stock.quantity = 50;
    w.store().stockItems.save(stock);

    w.prescribe(e.id, 10, "Dùng 10 viên");
    var rx = w
      .store()
      .prescriptions.findAll()
      .stream()
      .filter(r -> r.encounterId.equals(e.id))
      .findFirst()
      .orElseThrow();
    w.dispense(rx.id);
    assertEquals(40, stock.quantity);

    var task = care.request(
      new CareController.Request(e.id, "DRUG_RETURN", 3, rx.id, "Trả dư 3 viên")
    );
    care.advance(task.id, Map.of("approvalNote", "Đã kiểm nhập lại kho"));
    assertEquals(43, stock.quantity);
    assertEquals("COMPLETED", task.status);
  }

  @Test
  void paginatedEndpointsAndAdminSystemAreSecuredAndAccurate()
    throws Exception {
    var e = fresh("SELF");
    mvc
      .perform(
        get("/api/encounters/page").with(user("patient").roles("PATIENT"))
      )
      .andExpect(status().isForbidden());

    mvc
      .perform(
        get("/api/encounters/page")
          .param("room", "Nội tổng hợp")
          .param("q", "Hardening")
          .param("size", "10")
          .with(user("doctor").roles("DOCTOR"))
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.content[0].id").value(e.id))
      .andExpect(jsonPath("$.size").value(10));

    mvc
      .perform(
        get("/api/patients/page")
          .param("q", "Hardening")
          .with(user("reception").roles("RECEPTION"))
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(1)));

    mvc
      .perform(get("/api/admin/system").with(user("admin").roles("ADMIN")))
      .andExpect(status().isOk())
      .andExpect(header().string("X-Content-Type-Options", "nosniff"))
      .andExpect(header().string("X-Frame-Options", "SAMEORIGIN"))
      .andExpect(
        header().string("Referrer-Policy", "strict-origin-when-cross-origin")
      )
      .andExpect(
        header().string("Permissions-Policy", containsString("camera=()"))
      )
      .andExpect(jsonPath("$.bhxhConnected").value(false))
      .andExpect(jsonPath("$.lisPacsConnected").value(false))
      .andExpect(content().string(not(containsString("GEMINI_API_KEY"))));

    mvc
      .perform(get("/api/audit/page").with(user("doctor").roles("DOCTOR")))
      .andExpect(status().isForbidden());

    mvc
      .perform(get("/api/audit/page").with(user("admin").roles("ADMIN")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.content").isArray());
  }

  @Test
  void rateLimitFilterEnforcesPerMinuteWindowAndResets() {
    var limiter = new vn.his.shared.ApiRateLimitFilter(true, 10);
    for (int i = 0; i < 10; i++) assertTrue(limiter.allow("10.0.0.1", 100L));
    assertFalse(limiter.allow("10.0.0.1", 100L));
    assertTrue(limiter.allow("10.0.0.2", 100L));
    assertTrue(limiter.allow("10.0.0.1", 101L));
  }

  @Test
  void expandedCatalogServicesDrugsAndMedicalSuppliesWorkEndToEnd()
    throws Exception {
    var e = fresh("SELF");
    var bio = w.order(e.id, "BIO-18");
    assertEquals("LAB", bio.kind);
    assertEquals(180000, bio.price);

    var stock = new StockItem();
    stock.code = "PARA-500";
    stock.name = "Paracetamol 500mg";
    stock.warehouse = "PHARMACY";
    stock.quantity = 30;
    w.store().stockItems.save(stock);

    w.pay(e.id, 0, 0, 0, "", "CASH");

    mvc
      .perform(get("/api/catalog").with(user("doctor").roles("DOCTOR")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.length()").value(19));

    mvc
      .perform(
        get("/api/pharmacy/catalog").with(
          user("pharmacist").roles("PHARMACIST")
        )
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.length()").value(13));

    mvc
      .perform(
        post("/api/encounters/" + e.id + "/prescriptions")
          .with(user("doctor").roles("DOCTOR"))
          .contentType("application/json")
          .content(
            "{\"drugCode\":\"PARA-500\",\"quantity\":6,\"instruction\":\"Sáng 1 tối 1\"}"
          )
      )
      .andExpect(status().isOk());

    var rx = w
      .store()
      .prescriptions.findAll()
      .stream()
      .filter(r -> r.encounterId.equals(e.id) && "PARA-500".equals(r.drugCode))
      .findFirst()
      .orElseThrow();

    mvc
      .perform(
        post("/api/prescriptions/" + rx.id + "/dispense").with(
          user("pharmacist").roles("PHARMACIST")
        )
      )
      .andExpect(status().isOk());
    assertEquals(24, stock.quantity);
  }
}
