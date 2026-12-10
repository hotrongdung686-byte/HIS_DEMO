package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_receipt")
public class Receipt {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long encounterId;
  public String type;
  public long amount;
  public long gross;
  public long insurance;
  public long discount;
  public long sponsor;
  public long otherSupport;
  public long depositUsed;
  public long depositRefund;
  public String method;
  public String reason;
  public String source;
}
