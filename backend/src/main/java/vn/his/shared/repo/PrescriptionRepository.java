package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.Prescription;

public interface PrescriptionRepository extends JpaRepository<Prescription, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from Prescription p where p.id=:id")
  Optional<Prescription> locked(@Param("id") Long id);
}
