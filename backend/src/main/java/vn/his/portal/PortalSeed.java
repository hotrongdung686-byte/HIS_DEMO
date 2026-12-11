package vn.his.portal;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.*;
import vn.his.shared.Store;

@Configuration
@Profile("!test")
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
  name = "his.demo-data.enabled",
  havingValue = "true"
)
public class PortalSeed {

  @Bean
  @org.springframework.core.annotation.Order(100)
  CommandLineRunner initializePortalAccounts(
    Store s,
    PortalAccountRepository accounts
  ) {
    return args -> {
      var patients = s.patients
        .findAll()
        .stream()
        .sorted(java.util.Comparator.comparing(p -> p.id))
        .toList();
      for (int i = 0; i < Math.min(2, patients.size()); i++) {
        String username = i == 0 ? "patient" : "patient2";
        if (!accounts.existsById(username)) accounts.save(
          new PortalAccount(username, patients.get(i).id)
        );
      }
    };
  }
}
