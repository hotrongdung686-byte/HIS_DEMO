package vn.his.shared;

import java.util.*;
import org.springframework.context.annotation.*;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

  @Bean
  @org.springframework.core.annotation.Order(0)
  SecurityFilterChain metrics(HttpSecurity h) throws Exception {
    return h
      .securityMatcher(r -> r.getLocalPort() == 9091)
      .authorizeHttpRequests(a ->
        a
          .requestMatchers("/actuator/health", "/actuator/prometheus")
          .permitAll()
          .anyRequest()
          .denyAll()
      )
      .build();
  }

  @Bean
  PasswordEncoder encoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  @Profile("!keycloak")
  UserDetailsService users(
    PasswordEncoder enc,
    @org.springframework.beans.factory.annotation.Value(
      "${his.demo.password:}"
    ) String demoPassword
  ) {
    if (demoPassword == null || demoPassword.isBlank()) {
      throw new IllegalStateException(
        "HIS_DEMO_PASSWORD bắt buộc khi không dùng profile local/keycloak"
      );
    }
    var users = new ArrayList<UserDetails>();
    for (String role : List.of(
      "ADMIN",
      "RECEPTION",
      "DOCTOR",
      "NURSE",
      "CASHIER",
      "PHARMACIST",
      "TECHNICIAN",
      "PATIENT"
    ))
      users.add(
        User.withUsername(role.toLowerCase())
          .password(enc.encode(demoPassword))
          .roles(role)
          .build()
      );
    users.add(
      User.withUsername("patient2")
        .password(enc.encode(demoPassword))
        .roles("PATIENT")
        .build()
    );
    return new InMemoryUserDetailsManager(users);
  }

  private HttpSecurity common(HttpSecurity h) throws Exception {
    return h
      .csrf(c -> c.disable())
      .cors(Customizer.withDefaults())
      .sessionManagement(s ->
        s.sessionCreationPolicy(
          org.springframework.security.config.http.SessionCreationPolicy.STATELESS
        )
      )
      .headers(headers ->
        headers
          .frameOptions(frame -> frame.sameOrigin())
          .contentTypeOptions(Customizer.withDefaults())
          .referrerPolicy(r ->
            r.policy(
              org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN
            )
          )
          .permissionsPolicyHeader(p ->
            p.policy("camera=(), microphone=(), geolocation=(), payment=()")
          )
      )
      .authorizeHttpRequests(a ->
        a
          .requestMatchers("/actuator/health")
          .permitAll()
          .requestMatchers("/grafana", "/grafana/**")
          .permitAll()
          .requestMatchers(
            org.springframework.http.HttpMethod.GET,
            "/api/payments/callbacks/vnpay"
          )
          .permitAll()
          .requestMatchers(
            org.springframework.http.HttpMethod.POST,
            "/api/payments/callbacks/momo"
          )
          .permitAll()
          .requestMatchers(
            "/api/me",
            "/api/assistant/chat",
            "/api/assistant/config",
            "/api/assistant/guide",
            "/api/assistant/guide/stream",
            "/api/analytics/session"
          )
          .authenticated()
          .requestMatchers("/api/portal/**")
          .hasRole("PATIENT")
          .requestMatchers("/api/**", "/v3/**", "/swagger-ui/**")
          .hasAnyRole(
            "ADMIN",
            "RECEPTION",
            "DOCTOR",
            "NURSE",
            "CASHIER",
            "PHARMACIST",
            "TECHNICIAN"
          )
          .requestMatchers("/actuator/**")
          .hasRole("ADMIN")
          .anyRequest()
          .authenticated()
      );
  }

  @Bean
  @Profile("!keycloak")
  SecurityFilterChain local(
    HttpSecurity h,
    @org.springframework.beans.factory.annotation.Value(
      "${his.sso-enabled:false}"
    ) boolean sso,
    @org.springframework.beans.factory.annotation.Value(
      "${KEYCLOAK_ISSUER:http://localhost:8180/realms/his}"
    ) String issuer
  ) throws Exception {
    common(h).httpBasic(Customizer.withDefaults());
    if (sso) {
      var decoder =
        org.springframework.security.oauth2.jwt.NimbusJwtDecoder.withJwkSetUri(
          issuer + "/protocol/openid-connect/certs"
        ).build();
      decoder.setJwtValidator(
        org.springframework.security.oauth2.jwt.JwtValidators.createDefaultWithIssuer(
          issuer
        )
      );
      h.oauth2ResourceServer(o ->
        o.jwt(j ->
          j.decoder(decoder).jwtAuthenticationConverter(roleConverter())
        )
      );
    }
    return h.build();
  }

  private JwtAuthenticationConverter roleConverter() {
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
      var auth =
        new ArrayList<org.springframework.security.core.GrantedAuthority>();
      var realm = jwt.getClaimAsMap("realm_access");
      if (
        realm != null && realm.get("roles") instanceof List<?> roles
      ) for (Object r : roles)
        auth.add(
          new org.springframework.security.core.authority.SimpleGrantedAuthority(
            "ROLE_" + r.toString().toUpperCase()
          )
        );
      return auth;
    });
    return converter;
  }

  @Bean
  @Profile("keycloak")
  SecurityFilterChain sso(HttpSecurity h) throws Exception {
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
      var auth =
        new ArrayList<org.springframework.security.core.GrantedAuthority>();
      var realm = jwt.getClaimAsMap("realm_access");
      if (
        realm != null && realm.get("roles") instanceof List<?> roles
      ) for (Object r : roles)
        auth.add(
          new org.springframework.security.core.authority.SimpleGrantedAuthority(
            "ROLE_" + r.toString().toUpperCase()
          )
        );
      return auth;
    });
    return common(h)
      .oauth2ResourceServer(o ->
        o.jwt(j -> j.jwtAuthenticationConverter(converter))
      )
      .build();
  }
}
