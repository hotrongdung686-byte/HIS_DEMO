package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_refundrequest")
public class RefundRequest {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long encounterId;
  public Long orderId;
  public long amount;
  public String reason;
  public String status = "PENDING";
}
