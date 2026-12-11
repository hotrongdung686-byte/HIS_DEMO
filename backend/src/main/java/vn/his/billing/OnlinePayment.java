package vn.his.billing;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
  name = "his_online_payment",
  indexes = @Index(name = "idx_online_encounter", columnList = "encounterId")
)
public class OnlinePayment {

  @Id
  @Column(length = 40)
  public String id;

  @Version
  public Long version;

  @Column(unique = true, length = 50)
  public String requestKey;

  public Long encounterId;
  public String provider;
  public String status = "CREATING";
  public long amount;
  public int discountPercent;
  public long sponsor;
  public long otherSupport;

  @Column(length = 500)
  public String source;

  public long depositBalance;

  @Column(length = 8000)
  public String orderIds;

  @Column(length = 64)
  public String fingerprint;

  @Column(length = 5000)
  public String paymentUrl;

  public String providerTransactionId;
  public String resultCode;

  @Column(length = 500)
  public String message;

  public Long receiptId;
  public String createdBy;
  public Instant createdAt = Instant.now();
  public Instant updatedAt = Instant.now();
  public Instant expiresAt = Instant.now().plusSeconds(900);
  public Instant lastCheckedAt;
}
