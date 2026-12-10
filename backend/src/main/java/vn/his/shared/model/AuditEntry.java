package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_auditentry")
public class AuditEntry {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public String actor;
  public String action;
  public Long encounterId;
}
