package vn.his.shared;

import java.util.*;
import org.springframework.core.env.Environment;
import org.springframework.web.bind.annotation.*;
import vn.his.billing.PaymentConfig;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

  private final Access access;
  private final Store s;
  private final Environment env;
  private final PaymentConfig payments;

  public AdminController(
    Access access,
    Store s,
    Environment env,
    PaymentConfig payments
  ) {
    this.access = access;
    this.s = s;
    this.env = env;
    this.payments = payments;
  }

  @GetMapping("/system")
  public Map<String, Object> system() {
    access.require("ADMIN");
    var result = new LinkedHashMap<String, Object>();
    result.put("profiles", env.getActiveProfiles());
    result.put("patients", s.patients.count());
    result.put("encounters", s.encounters.count());
    result.put(
      "pendingEvents",
      s.integrationEvents
        .findAll()
        .stream()
        .filter(e -> !e.status.equals("SENT"))
        .count()
    );
    result.put(
      "redisCache",
      env.getProperty("his.redis-cache-enabled", "false")
    );
    result.put(
      "rabbitPublisher",
      env.getProperty("his.integrations-enabled", "false")
    );
    result.put("sso", env.getProperty("his.sso-enabled", "false"));
    result.put(
      "geminiConfigured",
      Boolean.parseBoolean(env.getProperty("GEMINI_ENABLED", "true")) &&
        !env.getProperty("GEMINI_API_KEY", "").isBlank()
    );
    result.put(
      "grafanaConfigured",
      !env.getProperty("GRAFANA_VIEWER_PASSWORD", "").isBlank()
    );
    result.put("vnpayConfigured", payments.configured("VNPAY"));
    result.put("momoConfigured", payments.configured("MOMO"));
    result.put("bhxhConnected", false);
    result.put("lisPacsConnected", false);
    result.put("serverTime", java.time.Instant.now().toString());
    return result;
  }
}
