package vn.his;

import static org.junit.jupiter.api.Assertions.*;

import java.sql.SQLException;
import java.util.*;
import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.Test;
import vn.his.shared.SchemaMigration;

class SchemaMigrationTest {

  @Test
  void appliesBaselineAndIndexesIdempotently() throws SQLException {
    var ds = new JdbcDataSource();
    ds.setURL("jdbc:h2:mem:his_migration_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
    ds.setUser("sa");
    ds.setPassword("");

    SchemaMigration.migrate(ds);
    SchemaMigration.migrate(ds);

    try (var conn = ds.getConnection(); var st = conn.createStatement()) {
      try (var rs = st.executeQuery("SELECT version FROM his_schema_migration ORDER BY version")) {
        var versions = new ArrayList<String>();
        while (rs.next()) versions.add(rs.getString(1));
        assertEquals(SchemaMigration.MIGRATIONS, versions);
      }
      for (String table : List.of(
        "HIS_PATIENT",
        "HIS_ENCOUNTER",
        "HIS_CLINICALORDER",
        "HIS_RECEIPT",
        "HIS_REFUNDREQUEST",
        "HIS_PRESCRIPTION",
        "HIS_STOCKITEM",
        "HIS_STOCKTRANSFER",
        "HIS_APPOINTMENT",
        "HIS_AUDITENTRY",
        "HIS_INTEGRATIONEVENT",
        "HIS_CARETASK",
        "HIS_ONLINE_PAYMENT",
        "PORTAL_ACCOUNT",
        "MEDICATION_ADMINISTRATION"
      )) {
        try (var rs = st.executeQuery("SELECT count(*) FROM " + table)) {
          assertTrue(rs.next());
        }
      }
    }
  }
}
