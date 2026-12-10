package vn.his;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import vn.his.inpatient.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
@WithMockUser(username = "admin", roles = "ADMIN")
class NursingTest {

  @Autowired
  Workflow w;

  @Autowired
  NursingController nursing;

  @Autowired
  CareController care;

  @Test
  void usageAndReturnCannotExceedDispensed() {
    var p = new Patient();
    p.name = "Nursing demo";
    p.birthYear = 1990;
    w.store().patients.save(p);
    var e = w.register(p.id, "SELF", 0, "Nội", false);
    e.bed = "Test-bed";
    var item = new StockItem();
    item.code = "DEMO-A";
    item.warehouse = "PHARMACY";
    item.quantity = 100;
    w.store().stockItems.save(item);
    w.prescribe(e.id, 10, "Mô phỏng");
    var rx = w
      .store()
      .prescriptions.findAll()
      .stream()
      .filter(r -> r.encounterId.equals(e.id))
      .findFirst()
      .orElseThrow();
    w.dispense(rx.id);
    nursing.given(new NursingController.Given(rx.id, 6, "Demo đã dùng"));
    assertThrows(IllegalArgumentException.class, () ->
      care.request(
        new CareController.Request(e.id, "DRUG_RETURN", 5, rx.id, "Dư")
      )
    );
    care.request(
      new CareController.Request(e.id, "DRUG_RETURN", 4, rx.id, "Dư")
    );
    assertThrows(IllegalArgumentException.class, () ->
      nursing.given(new NursingController.Given(rx.id, 1, "Vượt"))
    );
    assertEquals(
      6,
      nursing
        .list()
        .stream()
        .filter(a -> a.prescriptionId.equals(rx.id))
        .mapToInt(a -> a.quantity)
        .sum()
    );
  }
}
