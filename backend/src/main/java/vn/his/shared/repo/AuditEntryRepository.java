package vn.his.shared.repo;

import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.AuditEntry;

public interface AuditEntryRepository extends JpaRepository<AuditEntry, Long> {
  List<AuditEntry> findTop100ByOrderByIdDesc();

  List<AuditEntry> findTop50ByEncounterIdInOrderByIdDesc(
    Collection<Long> encounterIds
  );

  @Query(
    "select a from AuditEntry a where " +
      "(:encounterId is null or a.encounterId = :encounterId) and " +
      "(:q is null or lower(coalesce(a.actor,'')) like lower(concat('%', :q, '%')) or lower(coalesce(a.action,'')) like lower(concat('%', :q, '%'))) " +
      "order by a.id desc"
  )
  Page<AuditEntry> search(
    @Param("encounterId") Long encounterId,
    @Param("q") String q,
    Pageable pageable
  );
}
