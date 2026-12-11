package vn.his.billing;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnlinePaymentRepository
  extends JpaRepository<OnlinePayment, String>
{
  List<OnlinePayment> findByEncounterIdOrderByCreatedAtDesc(Long encounterId);
  Optional<OnlinePayment> findByRequestKey(String requestKey);
  boolean existsByProviderAndProviderTransactionIdAndIdNot(
    String provider,
    String transactionId,
    String id
  );
  boolean existsByEncounterIdAndStatusIn(
    Long encounterId,
    Collection<String> statuses
  );
}
