package vn.his;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import vn.his.portal.*;
import vn.his.shared.Store;
import vn.his.shared.model.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PortalSecurityTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  Store s;

  @Autowired
  PortalAccountRepository accounts;

  Patient own, other;

  @BeforeEach
  void setup() {
    own = new Patient();
    own.name = "Own patient";
    own.birthYear = 1990;
    s.patients.save(own);
    other = new Patient();
    other.name = "Other private patient";
    other.birthYear = 1990;
    s.patients.save(other);
    accounts.save(new PortalAccount("patient", own.id));
    for (var p : java.util.List.of(own, other)) {
      var a = new Appointment();
      a.patientId = p.id;
      a.patientName = p.name;
      a.room = "Nội tổng hợp";
      a.appointmentAt = "2030-01-01T08:00:00Z";
      s.appointments.save(a);
    }
  }

  @Test
  @WithMockUser(username = "patient", roles = "PATIENT")
  void scopesPatientData() throws Exception {
    mvc
      .perform(get("/api/portal/me"))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.patient.id").value(own.id))
      .andExpect(jsonPath("$.appointments.length()").value(1));
  }

  @Test
  @WithMockUser(username = "patient", roles = "PATIENT")
  void blocksStaffDataAndWrites() throws Exception {
    mvc.perform(get("/api/state")).andExpect(status().isForbidden());
    mvc.perform(get("/api/care-tasks")).andExpect(status().isForbidden());
    mvc
      .perform(
        post("/api/patients").contentType("application/json").content("{}")
      )
      .andExpect(status().isForbidden());
  }

  @Test
  @WithMockUser(username = "patient", roles = "PATIENT")
  void cannotCancelOtherPatientAppointment() throws Exception {
    var a = s.appointments
      .findAll()
      .stream()
      .filter(x -> x.patientId.equals(other.id))
      .findFirst()
      .orElseThrow();
    mvc
      .perform(
        post("/api/portal/appointments/" + a.id + "/cancel")
          .contentType("application/json")
          .content("{}")
      )
      .andExpect(status().isForbidden());
  }

  @Test
  @WithMockUser(username = "patient", roles = "PATIENT")
  void bookingUsesAuthenticatedIdentity() throws Exception {
    mvc
      .perform(
        post("/api/portal/appointments")
          .contentType("application/json")
          .content(
            "{\"room\":\"Nội tổng hợp\",\"appointmentAt\":\"2030-02-01T08:00:00Z\",\"reason\":\"Demo\",\"patientId\":" +
              other.id +
              "}"
          )
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.patientId").value(own.id));
  }

  @Test
  @WithMockUser(username = "doctor", roles = "DOCTOR")
  void staffCannotUsePatientPortal() throws Exception {
    mvc.perform(get("/api/portal/me")).andExpect(status().isForbidden());
  }
}
