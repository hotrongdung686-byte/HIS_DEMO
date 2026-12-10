package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_clinicalorder")
public class ClinicalOrder {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long encounterId;
  public String name;
  public String kind;
  public long price;
  public long insurancePrice;
  public long insuranceAmount;
  public String status = "ORDERED";

  @Column(length = 8000)
  public String resultText;

  public Long receiptId;
  public long patientPaid;
  public boolean refunded;
}
