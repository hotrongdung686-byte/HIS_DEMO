package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_caretask")
public class CareTask {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long encounterId;
  public String type;
  public int quantity;
  public Long prescriptionId;

  @Column(length = 3000)
  public String note;

  public String status = "REQUESTED";
  public String approvalNote;
}
