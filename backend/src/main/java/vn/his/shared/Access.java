package vn.his.shared;

import java.util.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class Access {

  public String actor() {
    var a = SecurityContextHolder.getContext().getAuthentication();
    if (a == null) throw new AccessDeniedException("Chưa xác thực");
    return a.getName();
  }

  public void require(String... roles) {
    if (!hasAnyRole(roles)) throw new AccessDeniedException(
      "Không đủ quyền thực hiện"
    );
  }

  public boolean hasAnyRole(String... roles) {
    var a = SecurityContextHolder.getContext().getAuthentication();
    if (a == null) return false;
    return a
      .getAuthorities()
      .stream()
      .anyMatch(
        g ->
          g.getAuthority().equals("ROLE_ADMIN") ||
          Arrays.stream(roles).anyMatch(r ->
            g.getAuthority().equals("ROLE_" + r)
          )
      );
  }

  public boolean isAdmin() {
    var a = SecurityContextHolder.getContext().getAuthentication();
    if (a == null) return false;
    return a
      .getAuthorities()
      .stream()
      .anyMatch(g -> g.getAuthority().equals("ROLE_ADMIN"));
  }
}
