package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.Encounter;

public interface EncounterRepository extends JpaRepository<Encounter, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select e from Encounter e where e.id=:id")
  Optional<Encounter> locked(@Param("id") Long id);

  boolean existsByPatientIdAndClosedFalse(Long patientId);

  List<Encounter> findByClosedFalse();

  List<Encounter> findTop50ByClosedTrueOrderByIdDesc();

  List<Encounter> findByPatientIdOrderByIdDesc(Long patientId);

  boolean existsByClosedFalseAndBed(String bed);

  long countByClosedFalseAndStatus(String status);

  @Query(
    "select e from Encounter e where " +
      "(:room is null or e.room = :room) and " +
      "(:department is null or e.department = :department) and " +
      "(:status is null or e.status = :status) and " +
      "(:closed is null or e.closed = :closed) and " +
      "(:q is null or lower(coalesce(e.patientName,'')) like lower(concat('%', :q, '%')) or cast(e.id as string) = :q or cast(e.patientId as string) = :q) " +
      "order by e.priority desc, e.id desc"
  )
  Page<Encounter> search(
    @Param("room") String room,
    @Param("department") String department,
    @Param("status") String status,
    @Param("closed") Boolean closed,
    @Param("q") String q,
    Pageable pageable
  );
}
