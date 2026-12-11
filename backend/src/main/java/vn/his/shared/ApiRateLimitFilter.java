package vn.his.shared;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Lightweight fixed-window per-client API rate limiter to protect against request floods
 * and credential-stuffing bursts without requiring external state.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class ApiRateLimitFilter extends OncePerRequestFilter {

  private final boolean enabled;
  private final int maxPerMinute;
  private final Map<String, Window> buckets = new ConcurrentHashMap<>();

  private static final class Window {

    long minute;
    int count;

    Window(long minute) {
      this.minute = minute;
      this.count = 0;
    }
  }

  public ApiRateLimitFilter(
    @Value("${his.rate-limit.enabled:true}") boolean enabled,
    @Value("${his.rate-limit.max-per-minute:300}") int maxPerMinute
  ) {
    this.enabled = enabled;
    this.maxPerMinute = Math.max(10, maxPerMinute);
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    if (!enabled) return true;
    String uri = request.getRequestURI();
    return (
      uri == null ||
      !uri.startsWith("/api/") ||
      uri.equals("/api/events/stream")
    );
  }

  @Override
  protected void doFilterInternal(
    HttpServletRequest request,
    HttpServletResponse response,
    FilterChain chain
  ) throws ServletException, IOException {
    String client = request.getRemoteAddr();
    if (client == null || client.isBlank()) client = "unknown";
    if (!allow(client, System.currentTimeMillis() / 60000L)) {
      response.setStatus(429);
      response.setCharacterEncoding(StandardCharsets.UTF_8.name());
      response.setContentType("application/json;charset=UTF-8");
      response.setHeader("Retry-After", "60");
      response
        .getWriter()
        .write(
          "{\"message\":\"Quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau.\"}"
        );
      return;
    }
    chain.doFilter(request, response);
  }

  public boolean allow(String key, long currentMinute) {
    if (buckets.size() > 10000) {
      buckets.entrySet().removeIf(e -> e.getValue().minute < currentMinute);
    }
    Window window = buckets.computeIfAbsent(key, k ->
      new Window(currentMinute)
    );
    synchronized (window) {
      if (window.minute != currentMinute) {
        window.minute = currentMinute;
        window.count = 0;
      }
      window.count++;
      return window.count <= maxPerMinute;
    }
  }
}
