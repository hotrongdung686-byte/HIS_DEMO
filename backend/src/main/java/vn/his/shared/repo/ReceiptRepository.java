package vn.his.shared.repo;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.Receipt;

public interface ReceiptRepository extends JpaRepository<Receipt, Long> {
  List<Receipt> findByEncounterIdIn(Collection<Long> encounterIds);
}
