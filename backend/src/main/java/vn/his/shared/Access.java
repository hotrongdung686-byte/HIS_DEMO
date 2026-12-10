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
    var a = SecurityContextHolder.getContext().getAuthentication();
    if (
      a == null ||
      a
        .getAuthorities()
        .stream()
        .noneMatch(
          g ->
            g.getAuthority().equals("ROLE_ADMIN") ||
            Arrays.stream(roles).anyMatch(r ->
              g.getAuthority().equals("ROLE_" + r)
            )
        )
    ) throw new AccessDeniedException("Không đủ quyền thực hiện");
  }
}
