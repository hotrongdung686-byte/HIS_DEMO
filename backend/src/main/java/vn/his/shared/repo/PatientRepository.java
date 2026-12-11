package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.Patient;

public interface PatientRepository extends JpaRepository<Patient, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from Patient p where p.id=:id")
  Optional<Patient> locked(@Param("id") Long id);

  List<Patient> findTop200ByOrderByIdDesc();

  @Query(
    "select p from Patient p where " +
      "(:q is null or lower(coalesce(p.name,'')) like lower(concat('%', :q, '%')) " +
      "or lower(coalesce(p.phone,'')) like lower(concat('%', :q, '%')) " +
      "or lower(coalesce(p.nationalId,'')) like lower(concat('%', :q, '%')) " +
      "or cast(p.id as string) = :q) " +
      "order by p.id desc"
  )
  Page<Patient> search(@Param("q") String q, Pageable pageable);
}
