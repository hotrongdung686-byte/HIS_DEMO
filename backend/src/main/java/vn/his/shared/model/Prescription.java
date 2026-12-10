package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_prescription")
public class Prescription {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long encounterId;
  public String drugCode;
  public String name;
  public int quantity;
  public String instruction;
  public String status = "PENDING";
}
