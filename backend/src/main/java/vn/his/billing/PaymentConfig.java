package vn.his.billing;

import java.util.Map;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class PaymentConfig {

  private final Environment env;

  public PaymentConfig(Environment env) {
    this.env = env;
  }

  public String get(String key) {
    return env.getProperty(key, "").trim();
  }

  public String get(String key, String fallback) {
    var v = get(key);
    return v.isEmpty() ? fallback : v;
  }

  public String frontend() {
    return get("PAYMENT_FRONTEND_URL", "http://localhost:5173").replaceAll(
      "/+$",
      ""
    );
  }

  public String callbackBase() {
    return get("PAYMENT_PUBLIC_BASE_URL", "http://localhost:8090").replaceAll(
      "/+$",
      ""
    );
  }

  public boolean configured(String provider) {
    return switch (provider) {
      case "VNPAY" -> !get("VNPAY_TMN_CODE").isEmpty() &&
        !get("VNPAY_HASH_SECRET").isEmpty();
      case "MOMO" -> !get("MOMO_PARTNER_CODE").isEmpty() &&
        !get("MOMO_ACCESS_KEY").isEmpty() &&
        !get("MOMO_SECRET_KEY").isEmpty();
      default -> false;
    };
  }

  public Map<String, Object> publicStatus() {
    return Map.of(
      "sandbox",
      true,
      "vnpay",
      configured("VNPAY"),
      "momo",
      configured("MOMO"),
      "cash",
      true
    );
  }
}
