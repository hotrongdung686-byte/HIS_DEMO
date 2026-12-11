package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.StockTransfer;

public interface StockTransferRepository
  extends JpaRepository<StockTransfer, Long>
{
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select t from StockTransfer t where t.id=:id")
  Optional<StockTransfer> locked(@Param("id") Long id);
}
