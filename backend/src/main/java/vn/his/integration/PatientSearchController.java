package vn.his.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.*;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.Patient;

@RestController
@RequestMapping("/api/patients")
public class PatientSearchController {

  private final Store s;
  private final Access access;
  private final ObjectMapper json;
  private final boolean enabled;
  private final String url;
  private final HttpClient client = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(2))
    .build();

  public PatientSearchController(
    Store s,
    Access access,
    ObjectMapper json,
    @Value("${his.search-enabled:false}") boolean enabled,
    @Value("${his.elasticsearch-url:http://localhost:9200}") String url
  ) {
    this.s = s;
    this.access = access;
    this.json = json;
    this.enabled = enabled;
    this.url = url;
  }

  @GetMapping("/search")
  public List<Patient> search(@RequestParam(defaultValue = "") String q)
    throws Exception {
    if (!enabled) return s.patients
      .findAll()
      .stream()
      .filter(p ->
        (p.id + " " + p.name + " " + p.phone)
          .toLowerCase()
          .contains(q.toLowerCase())
      )
      .limit(50)
      .toList();
    var body = json.writeValueAsString(
      Map.of(
        "size",
        50,
        "query",
        Map.of(
          "multi_match",
          Map.of("query", q, "fields", List.of("name", "phone"))
        )
      )
    );
    var request = HttpRequest.newBuilder(
      URI.create(url + "/his-patients/_search")
    )
      .timeout(Duration.ofSeconds(3))
      .header("Content-Type", "application/json")
      .POST(HttpRequest.BodyPublishers.ofString(body))
      .build();
    var result = client.send(request, HttpResponse.BodyHandlers.ofString());
    Workflow.check(
      result.statusCode() == 200,
      "Elasticsearch chưa sẵn sàng; cần lập chỉ mục"
    );
    var ids = new ArrayList<Long>();
    for (var h : json.readTree(result.body()).path("hits").path("hits"))
      ids.add(h.path("_id").asLong());
    return s.patients.findAllById(ids);
  }

  @PostMapping("/search-index")
  public Map<String, Object> reindex() throws Exception {
    access.require("ADMIN");
    Workflow.check(enabled, "Chưa bật his.search-enabled");
    for (var p : s.patients.findAll()) {
      var req = HttpRequest.newBuilder(
        URI.create(url + "/his-patients/_doc/" + p.id + "?refresh=true")
      )
        .timeout(Duration.ofSeconds(5))
        .header("Content-Type", "application/json")
        .PUT(
          HttpRequest.BodyPublishers.ofString(
            json.writeValueAsString(
              Map.of("name", p.name, "phone", p.phone == null ? "" : p.phone)
            )
          )
        )
        .build();
      var result = client.send(req, HttpResponse.BodyHandlers.ofString());
      Workflow.check(
        result.statusCode() < 300,
        "Không lập được chỉ mục tìm kiếm"
      );
    }
    return Map.of("indexed", s.patients.count());
  }
}
