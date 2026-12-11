package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.ClinicalOrder;

public interface ClinicalOrderRepository
  extends JpaRepository<ClinicalOrder, Long>
{
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from ClinicalOrder o where o.id=:id")
  Optional<ClinicalOrder> locked(@Param("id") Long id);

  List<ClinicalOrder> findByEncounterId(Long encounterId);

  List<ClinicalOrder> findByEncounterIdIn(Collection<Long> encounterIds);
}
