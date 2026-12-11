package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.CareTask;

public interface CareTaskRepository extends JpaRepository<CareTask, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select t from CareTask t where t.id=:id")
  Optional<CareTask> locked(@Param("id") Long id);

  boolean existsByEncounterIdAndStatusNot(Long encounterId, String status);

  List<CareTask> findByEncounterId(Long encounterId);

  List<CareTask> findByPrescriptionIdAndType(Long prescriptionId, String type);

  List<CareTask> findByEncounterIdIn(Collection<Long> encounterIds);
}
