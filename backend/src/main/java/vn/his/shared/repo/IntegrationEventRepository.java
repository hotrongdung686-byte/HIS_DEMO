package vn.his.shared.repo;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.IntegrationEvent;

public interface IntegrationEventRepository
  extends JpaRepository<IntegrationEvent, Long>
{
  List<IntegrationEvent> findTop100ByOrderByIdDesc();
}
