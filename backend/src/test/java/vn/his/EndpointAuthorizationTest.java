package vn.his;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.Store;
import vn.his.shared.model.Encounter;
import vn.his.shared.model.IntegrationEvent;
import vn.his.shared.model.Patient;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EndpointAuthorizationTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  Store store;

  @Test
  void doctorCannotAccessOnlinePaymentEndpoints() throws Exception {
    mvc
      .perform(get("/api/payments/x").with(httpBasic("doctor", "Demo@123")))
      .andExpect(status().isForbidden());
    mvc
      .perform(
        get("/api/encounters/1/online-payments").with(
          httpBasic("doctor", "Demo@123")
        )
      )
      .andExpect(status().isForbidden());
    mvc
      .perform(
        post("/api/payments/x/refresh").with(httpBasic("doctor", "Demo@123"))
      )
      .andExpect(status().isForbidden());
  }

  @Test
  void cashierCannotAccessAuditPage() throws Exception {
    mvc
      .perform(get("/api/audit/page").with(httpBasic("cashier", "Demo@123")))
      .andExpect(status().isForbidden());
  }

  @Test
  void patientCannotAccessStaffApiEndpoints() throws Exception {
    for (String path : List.of(
      "/api/state",
      "/api/patients/page",
      "/api/encounters/page",
      "/api/audit/page",
      "/api/payments/config",
      "/api/payments/x",
      "/api/encounters/1/online-payments",
      "/api/admin/system",
      "/api/catalog"
    )) {
      mvc
        .perform(get(path).with(httpBasic("patient", "Demo@123")))
        .andExpect(status().isForbidden());
    }
  }

  @Test
  void unauthenticatedRequestsReturn401() throws Exception {
    for (String path : List.of(
      "/api/me",
      "/api/state",
      "/api/patients/page",
      "/api/encounters/page",
      "/api/audit/page",
      "/api/payments/x",
      "/api/encounters/1/online-payments",
      "/api/portal/me",
      "/api/admin/system"
    )) {
      mvc.perform(get(path)).andExpect(status().isUnauthorized());
    }
  }

  @Test
  void stateIsScopedByRoleAndClosedEncounterWindow() throws Exception {
    var ev = new IntegrationEvent();
    ev.eventType = "TEST_EVENT";
    ev.payload = "{}";
    store.integrationEvents.save(ev);

    var p = new Patient();
    p.name = "Old Closed Patient";
    p.birthYear = 1985;
    p.sex = "Nam";
    store.patients.save(p);

    Encounter oldest = null;
    for (int i = 0; i < 55; i++) {
      var e = new Encounter();
      e.patientId = p.id;
      e.patientName = p.name;
      e.closed = true;
      e.status = "CLOSED";
      store.encounters.save(e);
      if (i == 0) oldest = e;
    }

    mvc
      .perform(get("/api/state").with(httpBasic("technician", "Demo@123")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.events", hasSize(0)))
      .andExpect(jsonPath("$.transfers", hasSize(0)))
      .andExpect(
        jsonPath("$.encounters[*].id", not(hasItem(oldest.id.intValue())))
      );

    mvc
      .perform(get("/api/state").with(httpBasic("admin", "Demo@123")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.events[*].eventType", hasItem("TEST_EVENT")));
  }

  @Test
  void publicHealthPingWorksAndCachedAuthRejectsWrongPassword()
    throws Exception {
    mvc
      .perform(get("/api/health"))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.status").value("UP"));

    mvc
      .perform(get("/api/me").with(httpBasic("admin", "Demo@123")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.username").value("admin"));

    mvc
      .perform(get("/api/me").with(httpBasic("admin", "Demo@123")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.username").value("admin"));

    mvc
      .perform(get("/api/me").with(httpBasic("admin", "WrongPass!")))
      .andExpect(status().isUnauthorized());
  }
}
