package vn.his;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.SQLException;
import java.util.ArrayList;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest(
  properties = {
    "spring.flyway.enabled=true",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.datasource.url=jdbc:h2:mem:flywaycheck;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
  }
)
@ActiveProfiles("test")
class FlywaySchemaTest {

  @Autowired
  DataSource dataSource;

  @Test
  void appliesFlywayMigrationsAndValidatesJpaSchema() throws SQLException {
    var versions = new ArrayList<String>();
    try (
      var conn = dataSource.getConnection();
      var st = conn.createStatement();
      var rs = st.executeQuery(
        "SELECT \"version\" FROM \"flyway_schema_history\" WHERE \"success\" = TRUE ORDER BY \"installed_rank\""
      )
    ) {
      while (rs.next()) {
        versions.add(rs.getString(1));
      }
    }
    assertTrue(
      versions.contains("1"),
      "Missing Flyway V1 migration: " + versions
    );
    assertTrue(
      versions.contains("2"),
      "Missing Flyway V2 migration: " + versions
    );
  }
}
