package vn.his.shared;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.model.*;

@Configuration
@Profile("!test")
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
  name = "his.demo-data.enabled",
  havingValue = "true"
)
public class SeedData {

  @Bean
  @org.springframework.core.annotation.Order(0)
  CommandLineRunner seed(Store s) {
    return args -> {
      if (s.patients.count() > 0) return;
      for (String name : new String[] {
        "Nguyễn Minh An",
        "Trần Hoài Thương",
        "Lê Quang Huy",
      }) {
        var p = new Patient();
        p.name = name;
        p.birthYear = 1992;
        p.sex = "Nam";
        p.allergy = "Chưa ghi nhận";
        p.insuranceNumber = "DEMO-" + name.hashCode();
        p.insuranceUntil = "2030-12-31";
        s.patients.save(p);
      }
      for (String warehouse : new String[] { "MAIN", "PHARMACY", "WARD" }) {
        var i = new StockItem();
        i.code = "DEMO-A";
        i.name = "Thuốc mô phỏng A";
        i.unit = "viên";
        i.warehouse = warehouse;
        i.quantity = warehouse.equals("MAIN") ? 1000 : 200;
        i.lot = "DEMO-2026";
        i.expires = "2028-12-31";
        s.stockItems.save(i);
      }
    };
  }
}
