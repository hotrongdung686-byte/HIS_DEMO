package vn.his.inpatient;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
public class MedicationAdministration {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long encounterId;
  public Long prescriptionId;
  public int quantity;
  public String note;
  public String actor;
  public Instant createdAt = Instant.now();
}
