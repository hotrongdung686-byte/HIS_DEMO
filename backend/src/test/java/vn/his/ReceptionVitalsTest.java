package vn.his;

import static org.junit.jupiter.api.Assertions.*;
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
import vn.his.shared.Store;
import vn.his.shared.model.Appointment;
import vn.his.shared.model.Patient;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@WithMockUser(username = "reception-test", roles = "RECEPTION")
class ReceptionVitalsTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  Store store;

  @Autowired
  ObjectMapper json;

  Patient patient() {
    var p = new Patient();
    p.name = "Vitals test";
    p.birthYear = 1990;
    return store.patients.save(p);
  }

  @Test
  void registrationPersistsVitalsAndRejectsOversizedInput() throws Exception {
    var p = patient();
    String body = json.writeValueAsString(
      Map.of(
        "patientId",
        p.id,
        "payer",
        "SELF",
        "room",
        "Nhi",
        "vitals",
        "SpO₂: 98 %; Mạch: 72 lần/phút"
      )
    );
    var result = mvc
      .perform(
        post("/api/encounters").contentType("application/json").content(body)
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.vitals").value("SpO₂: 98 %; Mạch: 72 lần/phút"))
      .andReturn();
    long id = json
      .readTree(result.getResponse().getContentAsString())
      .get("id")
      .asLong();
    assertEquals(
      "SpO₂: 98 %; Mạch: 72 lần/phút",
      store.encounters.findById(id).orElseThrow().vitals
    );
    var other = patient();
    mvc
      .perform(
        post("/api/encounters")
          .contentType("application/json")
          .content(
            json.writeValueAsString(
              Map.of(
                "patientId",
                other.id,
                "payer",
                "SELF",
                "room",
                "Nhi",
                "vitals",
                "x".repeat(1001)
              )
            )
          )
      )
      .andExpect(status().isBadRequest());
    assertFalse(
      store.encounters
        .findAll()
        .stream()
        .anyMatch(e -> e.patientId.equals(other.id))
    );
  }

  @Test
  void appointmentCheckinRetainsVitals() throws Exception {
    var p = patient();
    var a = new Appointment();
    a.patientId = p.id;
    a.patientName = p.name;
    a.room = "Nhi";
    a.appointmentAt = "2026-11-13T09:00:00+07:00";
    a.status = "BOOKED";
    store.appointments.save(a);
    mvc
      .perform(
        post("/api/appointments/" + a.id + "/checkin")
          .contentType("application/json")
          .content(
            json.writeValueAsString(
              Map.of("payer", "SELF", "vitals", "Nhiệt độ: 36.7 °C")
            )
          )
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.vitals").value("Nhiệt độ: 36.7 °C"));
    assertEquals(
      "CHECKED_IN",
      store.appointments.findById(a.id).orElseThrow().status
    );
  }

  @Test
  void detailSnapshotRetainsBeneficiariesAndCardCustody() throws Exception {
    var p = patient();
    String details = json.writeValueAsString(
      Map.of(
        "referralNumber",
        "GCV-TEST",
        "cardHeld",
        true,
        "beneficiaries",
        java.util.List.of(
          Map.of(
            "name",
            "Người thụ hưởng thử",
            "relation",
            "Con",
            "phone",
            "0900000000"
          )
        )
      )
    );
    var response = mvc
      .perform(
        post("/api/encounters")
          .contentType("application/json")
          .content(
            json.writeValueAsString(
              Map.of(
                "patientId",
                p.id,
                "payer",
                "SELF",
                "room",
                "Nhi",
                "intakeDetails",
                details
              )
            )
          )
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.cardHeld").value(true))
      .andReturn();
    long id = json
      .readTree(response.getResponse().getContentAsString())
      .get("id")
      .asLong();
    var stored = json.readTree(
      store.encounters.findById(id).orElseThrow().intakeDetails
    );
    assertEquals("GCV-TEST", stored.path("referralNumber").asText());
    assertEquals(
      "Người thụ hưởng thử",
      stored.path("beneficiaries").get(0).path("name").asText()
    );
  }

  @Test
  void malformedDetailsDoNotCreateAnEncounter() throws Exception {
    var p = patient();
    mvc
      .perform(
        post("/api/encounters")
          .contentType("application/json")
          .content(
            json.writeValueAsString(
              Map.of(
                "patientId",
                p.id,
                "payer",
                "SELF",
                "room",
                "Nhi",
                "intakeDetails",
                "[1,2]"
              )
            )
          )
      )
      .andExpect(status().isBadRequest());
    assertFalse(
      store.encounters
        .findAll()
        .stream()
        .anyMatch(e -> e.patientId.equals(p.id))
    );
  }
}
