package vn.his.shared.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.Receipt;

public interface ReceiptRepository extends JpaRepository<Receipt, Long> {}
