package vn.his.shared;

import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

/**
 * Lightweight, idempotent SQL migration runner executed before JPA EntityManagerFactory startup.
 * Tracks applied versions in {@code his_schema_migration} without touching existing user rows.
 */
@Configuration
@ConditionalOnProperty(name = "his.migrations.enabled", havingValue = "true", matchIfMissing = true)
public class SchemaMigration {

  private static final Logger log = LoggerFactory.getLogger(SchemaMigration.class);
  public static final List<String> MIGRATIONS = List.of(
    "db/migration/V1__baseline_schema.sql",
    "db/migration/V2__indexes.sql"
  );

  @Bean
  static BeanFactoryPostProcessor entityManagerDependsOnMigrations() {
    return (ConfigurableListableBeanFactory beanFactory) -> {
      if (beanFactory.containsBeanDefinition("entityManagerFactory")) {
        var def = beanFactory.getBeanDefinition("entityManagerFactory");
        var existing = def.getDependsOn();
        if (existing == null || existing.length == 0) {
          def.setDependsOn("schemaMigrationRunner");
        } else {
          var next = new String[existing.length + 1];
          System.arraycopy(existing, 0, next, 0, existing.length);
          next[existing.length] = "schemaMigrationRunner";
          def.setDependsOn(next);
        }
      }
    };
  }

  @Bean
  String schemaMigrationRunner(DataSource dataSource) throws SQLException {
    migrate(dataSource);
    return "ok";
  }

  public static void migrate(DataSource dataSource) throws SQLException {
    try (var conn = dataSource.getConnection()) {
      try (var st = conn.createStatement()) {
        st.execute(
          "CREATE TABLE IF NOT EXISTS his_schema_migration (" +
          "version VARCHAR(100) PRIMARY KEY, " +
          "applied_at TIMESTAMP WITH TIME ZONE NOT NULL)"
        );
      }
      for (String path : MIGRATIONS) {
        if (isApplied(conn, path)) continue;
        var populator = new ResourceDatabasePopulator(new ClassPathResource(path));
        populator.setSqlScriptEncoding("UTF-8");
        populator.execute(dataSource);
        try (var ps = conn.prepareStatement("INSERT INTO his_schema_migration(version, applied_at) VALUES (?, ?)")) {
          ps.setString(1, path);
          ps.setObject(2, java.sql.Timestamp.from(Instant.now()));
          ps.executeUpdate();
        }
        log.info("Applied schema migration {}", path);
      }
    }
  }

  private static boolean isApplied(java.sql.Connection conn, String version) throws SQLException {
    try (var ps = conn.prepareStatement("SELECT 1 FROM his_schema_migration WHERE version = ?")) {
      ps.setString(1, version);
      try (var rs = ps.executeQuery()) {
        return rs.next();
      }
    }
  }
}
