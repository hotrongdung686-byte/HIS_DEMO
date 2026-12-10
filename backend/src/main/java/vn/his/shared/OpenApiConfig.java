package vn.his.shared;

import io.swagger.v3.oas.models.*;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.*;
import org.springframework.context.annotation.*;

@Configuration
public class OpenApiConfig {

  @Bean
  OpenAPI openapi() {
    return new OpenAPI()
      .info(
        new Info()
          .title("HIS Demo API")
          .version("1.0")
          .description("Mô phỏng HIS theo luồng ngoại trú, nội trú và BHYT")
      )
      .components(
        new Components()
          .addSecuritySchemes(
            "basicAuth",
            new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("basic")
          )
          .addSecuritySchemes(
            "bearerAuth",
            new SecurityScheme()
              .type(SecurityScheme.Type.HTTP)
              .scheme("bearer")
              .bearerFormat("JWT")
          )
      )
      .addSecurityItem(new SecurityRequirement().addList("basicAuth"))
      .addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
  }
}
