package vn.his.shared.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.his.shared.model.RefundRequest;

public interface RefundRequestRepository
  extends JpaRepository<RefundRequest, Long> {}
