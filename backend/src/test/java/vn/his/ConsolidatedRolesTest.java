package vn.his;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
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
import vn.his.inpatient.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@WithMockUser(roles = "ADMIN")
class ConsolidatedRolesTest {

  @Autowired
  Workflow w;

  @Autowired
  CareController care;

  @Autowired
  MockMvc mvc;

  Encounter encounter() {
    var p = new Patient();
    p.name = "Role merge demo";
    p.birthYear = 1990;
    w.store().patients.save(p);
    return w.register(p.id, "SELF", 0, "Nội", false);
  }

  @Test
  void receptionHandlesFilesButCannotCloseTreatment() throws Exception {
    var e = encounter();
    w.pay(e.id, 0, 0, 0, "", "CASH");
    e.status = "ADMISSION_ORDERED";
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/admission-file").with(
          user("reception").roles("RECEPTION")
        )
      )
      .andExpect(status().isOk());
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/close")
          .with(user("reception").roles("RECEPTION"))
          .contentType("application/json")
          .content("{\"outcome\":\"Demo\"}")
      )
      .andExpect(status().isForbidden());
    e.closed = true;
    mvc
      .perform(
        post("/api/encounters/" + e.id + "/archive").with(
          user("reception").roles("RECEPTION")
        )
      )
      .andExpect(status().isOk());
  }

  @Test
  void nurseHandlesMealsAndTechnicianHandlesBlood() throws Exception {
    var e = encounter();
    e.bed = "Test-bed";
    var meal = care.request(
      new CareController.Request(e.id, "MEAL", 1, null, "Ăn mô phỏng")
    );
    var blood = care.request(
      new CareController.Request(e.id, "BLOOD", 1, null, "Máu mô phỏng")
    );
    mvc
      .perform(
        post("/api/care-tasks/" + meal.id + "/advance")
          .with(user("nurse").roles("NURSE"))
          .contentType("application/json")
          .content("{\"approvalNote\":\"Duyệt suất ăn\"}")
      )
      .andExpect(status().isOk());
    mvc
      .perform(
        post("/api/care-tasks/" + blood.id + "/advance")
          .with(user("nurse").roles("NURSE"))
          .contentType("application/json")
          .content("{\"approvalNote\":\"Không đúng vai trò\"}")
      )
      .andExpect(status().isForbidden());
    mvc
      .perform(
        post("/api/care-tasks/" + blood.id + "/advance")
          .with(user("technician").roles("TECHNICIAN"))
          .contentType("application/json")
          .content("{\"approvalNote\":\"Kiểm tra mô phỏng\"}")
      )
      .andExpect(status().isOk());
  }

  @Test
  void retiredAccountsCannotLogin() throws Exception {
    for (String username : java.util.List.of(
      "records",
      "dietitian",
      "bloodbank",
      "doctor_inpatient"
    ))
      mvc
        .perform(get("/api/me").with(httpBasic(username, "Demo@123")))
        .andExpect(status().isUnauthorized());
  }
}
