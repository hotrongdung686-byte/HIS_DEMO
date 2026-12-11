package vn.his.shared.repo;

import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import vn.his.shared.model.StockItem;

public interface StockItemRepository extends JpaRepository<StockItem, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from StockItem s where s.id=:id")
  Optional<StockItem> locked(@Param("id") Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
    "select s from StockItem s where s.code=:code and s.warehouse=:warehouse order by s.id asc"
  )
  List<StockItem> lockedByCodeAndWarehouse(
    @Param("code") String code,
    @Param("warehouse") String warehouse
  );
}
