package vn.his.analytics;

import static vn.his.shared.Workflow.check;

import jakarta.servlet.http.*;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.Access;

@RestController
public class GrafanaController {

  private final Access access;
  private final Environment env;
  private final HttpClient client = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(5))
    .followRedirects(HttpClient.Redirect.NEVER)
    .build();

  private record Session(String username, Instant until) {}

  private final Map<String, Session> sessions = new ConcurrentHashMap<>();

  public GrafanaController(Access access, Environment env) {
    this.access = access;
    this.env = env;
  }

  private String base() {
    return env.getProperty("GRAFANA_URL", "http://localhost:3300");
  }

  private String credentials() {
    return Base64.getEncoder().encodeToString(
      (
        env.getProperty("GRAFANA_VIEWER_USER", "his-viewer") +
        ":" +
        env.getProperty("GRAFANA_VIEWER_PASSWORD", "")
      ).getBytes(StandardCharsets.UTF_8)
    );
  }

  private boolean isHttps(HttpServletRequest request) {
    return (
      request != null &&
      (request.isSecure() ||
        "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto")))
    );
  }

  private Set<String> allowedOrigins() {
    var origins = new LinkedHashSet<String>();
    origins.add("http://localhost:5173");
    origins.add("http://localhost:8088");
    String frontend = env.getProperty("HIS_FRONTEND_URL", "").trim();
    if (!frontend.isEmpty()) origins.add(frontend.replaceAll("/+$", ""));
    for (String entry : env.getProperty("HIS_ALLOWED_ORIGINS", "").split(",")) {
      String trimmed = entry.trim().replaceAll("/+$", "");
      if (!trimmed.isEmpty()) origins.add(trimmed);
    }
    return origins;
  }

  @PostMapping("/api/analytics/session")
  public ResponseEntity<?> session(HttpServletRequest request) {
    access.require("CASHIER");
    check(
      !env.getProperty("GRAFANA_VIEWER_PASSWORD", "").isBlank(),
      "Chưa thiết lập kết nối Grafana"
    );
    try {
      var r = client.send(
        HttpRequest.newBuilder(URI.create(base() + "/grafana/api/user"))
          .header("Authorization", "Basic " + credentials())
          .timeout(Duration.ofSeconds(8))
          .GET()
          .build(),
        HttpResponse.BodyHandlers.discarding()
      );
      check(
        r.statusCode() == 200,
        "Grafana chưa sẵn sàng hoặc tài khoản xem chưa được thiết lập"
      );
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw new IllegalArgumentException("Kết nối Grafana bị gián đoạn");
    } catch (java.io.IOException ex) {
      throw new IllegalArgumentException(
        "Chưa kết nối được Grafana. Hãy kiểm tra dịch vụ giám sát."
      );
    }
    sessions
      .entrySet()
      .removeIf(e -> e.getValue().until.isBefore(Instant.now()));
    check(
      sessions.size() < 500,
      "Quá nhiều phiên biểu đồ; vui lòng thử lại sau"
    );
    String token = UUID.randomUUID().toString() + UUID.randomUUID();
    sessions.put(
      token,
      new Session(access.actor(), Instant.now().plusSeconds(900))
    );
    var cookie = ResponseCookie.from("HIS_ANALYTICS", token)
      .httpOnly(true)
      .secure(isHttps(request))
      .sameSite("Strict")
      .path("/grafana")
      .maxAge(Duration.ofMinutes(15))
      .build();
    return ResponseEntity.ok()
      .header(HttpHeaders.SET_COOKIE, cookie.toString())
      .body(
        Map.of(
          "url",
          "/grafana/d/his-operations/his-operations",
          "refreshSeconds",
          10
        )
      );
  }

  @DeleteMapping("/api/analytics/session")
  public ResponseEntity<Void> revoke(HttpServletRequest request) {
    String actor = access.actor();
    sessions.entrySet().removeIf(e -> e.getValue().username.equals(actor));
    return ResponseEntity.noContent()
      .header(
        HttpHeaders.SET_COOKIE,
        ResponseCookie.from("HIS_ANALYTICS", "")
          .path("/grafana")
          .httpOnly(true)
          .secure(isHttps(request))
          .sameSite("Strict")
          .maxAge(0)
          .build()
          .toString()
      )
      .build();
  }

  @RequestMapping(
    value = { "/grafana", "/grafana/**" },
    method = { RequestMethod.GET, RequestMethod.HEAD, RequestMethod.POST }
  )
  public ResponseEntity<byte[]> proxy(
    HttpServletRequest request,
    @RequestBody(required = false) byte[] body
  ) throws Exception {
    String token = Arrays.stream(
      Optional.ofNullable(request.getCookies()).orElse(new Cookie[0])
    )
      .filter(c -> c.getName().equals("HIS_ANALYTICS"))
      .map(Cookie::getValue)
      .findFirst()
      .orElse("");
    Session session = sessions.get(token);
    if (
      session == null || session.until.isBefore(Instant.now())
    ) return ResponseEntity.status(401).body(
      "Phiên biểu đồ hết hạn. Tải lại biểu đồ từ HIS.".getBytes(
        StandardCharsets.UTF_8
      )
    );
    String path = request.getRequestURI();
    if (
      request.getMethod().equals("POST") &&
      !path.equals("/grafana/api/ds/query")
    ) return ResponseEntity.status(403).build();
    if (body != null && body.length > 1048576) return ResponseEntity.status(
      413
    ).build();
    if (request.getMethod().equals("POST")) {
      String origin = request.getHeader("Origin");
      if (
        origin != null && !allowedOrigins().contains(origin)
      ) return ResponseEntity.status(403).build();
    }
    String query = request.getQueryString();
    var upstream = HttpRequest.newBuilder(
      URI.create(base() + path + (query == null ? "" : "?" + query))
    )
      .timeout(Duration.ofSeconds(20))
      .header("Authorization", "Basic " + credentials());
    if (request.getContentType() != null) upstream.header(
      "Content-Type",
      request.getContentType()
    );
    upstream.method(
      request.getMethod(),
      body == null
        ? HttpRequest.BodyPublishers.noBody()
        : HttpRequest.BodyPublishers.ofByteArray(body)
    );
    var result = client.send(
      upstream.build(),
      HttpResponse.BodyHandlers.ofByteArray()
    );
    var response = ResponseEntity.status(result.statusCode()).header(
      "Cache-Control",
      path.contains("/public/") ? "private, max-age=3600" : "no-store"
    );
    result
      .headers()
      .firstValue("content-type")
      .ifPresent(t -> response.header("Content-Type", t));
    result
      .headers()
      .firstValue("location")
      .ifPresent(t -> response.header("Location", t));
    return response.body(result.body());
  }
}
