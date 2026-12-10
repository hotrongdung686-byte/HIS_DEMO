package vn.his;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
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
import vn.his.shared.*;
import vn.his.shared.model.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApiSecurityTest {

  @Autowired
  MockMvc mvc;

  @Autowired
  Store store;

  @Test
  void requiresAuthentication() throws Exception {
    mvc.perform(get("/api/state")).andExpect(status().isUnauthorized());
  }

  @Test
  @WithMockUser(roles = "RECEPTION")
  void blocksCashierOperation() throws Exception {
    mvc
      .perform(
        post("/api/encounters/1/deposits")
          .contentType("application/json")
          .content("{\"amount\":1000,\"method\":\"CASH\"}")
      )
      .andExpect(status().isForbidden());
  }

  @Test
  @WithMockUser(roles = "RECEPTION")
  void validatesPatient() throws Exception {
    mvc
      .perform(
        post("/api/patients")
          .contentType("application/json")
          .content("{\"name\":\"\",\"birthYear\":1800,\"sex\":\"Nam\"}")
      )
      .andExpect(status().isBadRequest());
  }

  @Test
  void loginAndOpenApi() throws Exception {
    mvc
      .perform(get("/api/me").with(httpBasic("admin", "Demo@123")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.username").value("admin"));
    mvc
      .perform(get("/v3/api-docs").with(httpBasic("admin", "Demo@123")))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.paths['/api/encounters']").exists());
  }

  @Test
  @WithMockUser(roles = "RECEPTION")
  void createsValidatedPatient() throws Exception {
    mvc
      .perform(
        post("/api/patients")
          .contentType("application/json")
          .content(
            "{\"name\":\"Test patient\",\"birthYear\":1990,\"sex\":\"Nam\",\"phone\":\"\",\"allergy\":\"Demo\"}"
          )
      )
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.id").isNumber());
  }
}
