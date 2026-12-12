package vn.his.shared;

import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api")
public class QueryController {

  private final Workflow w;
  private final LiveEvents live;
  private final org.springframework.data.redis.core.StringRedisTemplate redis;
  private final com.fasterxml.jackson.databind.ObjectMapper json;

  @org.springframework.beans.factory.annotation.Value(
    "${his.redis-cache-enabled:false}"
  )
  boolean cache;

  public QueryController(
    Workflow w,
    LiveEvents live,
    org.springframework.data.redis.core.StringRedisTemplate redis,
    com.fasterxml.jackson.databind.ObjectMapper json
  ) {
    this.w = w;
    this.live = live;
    this.redis = redis;
    this.json = json;
  }

  @GetMapping("/state")
  public Map<String, Object> state() {
    return w.state();
  }

  public record PageView<T>(
    List<T> content,
    int page,
    int size,
    long totalElements,
    int totalPages
  ) {
    static <T> PageView<T> of(Page<T> p) {
      return new PageView<>(
        p.getContent(),
        p.getNumber(),
        p.getSize(),
        p.getTotalElements(),
        p.getTotalPages()
      );
    }
  }

  @GetMapping("/patients/page")
  public PageView<vn.his.shared.model.Patient> patientsPage(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "20") int size
  ) {
    String term = q.trim().isEmpty() ? null : q.trim();
    return PageView.of(
      w
        .store()
        .patients.search(
          term,
          PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100))
        )
    );
  }

  @GetMapping("/encounters/page")
  public PageView<vn.his.shared.model.Encounter> encountersPage(
    @RequestParam(required = false) String room,
    @RequestParam(required = false) String department,
    @RequestParam(required = false) String status,
    @RequestParam(required = false) Boolean closed,
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "20") int size
  ) {
    return PageView.of(
      w
        .store()
        .encounters.search(
          blankToNull(room),
          blankToNull(department),
          blankToNull(status),
          closed,
          blankToNull(q),
          PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100))
        )
    );
  }

  @GetMapping("/audit/page")
  public PageView<vn.his.shared.model.AuditEntry> auditPage(
    @RequestParam(required = false) Long encounterId,
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "30") int size
  ) {
    w.access().require("ADMIN");
    return PageView.of(
      w
        .store()
        .auditEntrys.search(
          encounterId,
          blankToNull(q),
          PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100))
        )
    );
  }

  private static String blankToNull(String value) {
    return value == null || value.trim().isEmpty() ? null : value.trim();
  }

  @GetMapping("/health")
  public Map<String, String> health() {
    return Map.of("status", "UP");
  }

  @GetMapping("/me")
  public Map<String, Object> me() {
    var a = SecurityContextHolder.getContext().getAuthentication();
    return Map.of(
      "username",
      a.getName(),
      "roles",
      a.getAuthorities().stream().map(Object::toString).toList()
    );
  }

  @GetMapping(value = "/events/stream", produces = "text/event-stream")
  public SseEmitter stream() {
    return live.subscribe();
  }

  @GetMapping("/catalog")
  public List<Map<String, Object>> catalog() throws Exception {
    if (cache) {
      String hit = redis.opsForValue().get("his:catalog:v2");
      if (hit != null) return json.readValue(
        hit,
        new com.fasterxml.jackson.core.type.TypeReference<
          List<Map<String, Object>>
        >() {}
      );
    }
    var result = Catalog.SERVICES.stream()
      .map(s ->
        Map.<String, Object>of(
          "code",
          s.code(),
          "name",
          s.name(),
          "kind",
          s.kind(),
          "price",
          s.price(),
          "covered",
          s.covered()
        )
      )
      .toList();
    if (cache) redis
      .opsForValue()
      .set(
        "his:catalog:v2",
        json.writeValueAsString(result),
        java.time.Duration.ofMinutes(15)
      );
    return result;
  }

  @GetMapping("/pharmacy/catalog")
  public List<Map<String, Object>> pharmacyCatalog() {
    return Catalog.STOCK_ITEMS.stream()
      .map(s ->
        Map.<String, Object>of(
          "code",
          s.code(),
          "name",
          s.name(),
          "category",
          s.category(),
          "unit",
          s.unit()
        )
      )
      .toList();
  }
}
