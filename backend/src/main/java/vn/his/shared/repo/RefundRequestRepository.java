package vn.his.shared.repo;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.RefundRequest;

public interface RefundRequestRepository
  extends JpaRepository<RefundRequest, Long>
{
  List<RefundRequest> findByEncounterIdIn(Collection<Long> encounterIds);

  boolean existsByOrderIdAndStatus(Long orderId, String status);

  boolean existsByEncounterIdAndStatus(Long encounterId, String status);
}
