package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_integrationevent")
public class IntegrationEvent {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public String eventType;
  public Long encounterId;

  @Column(length = 8000)
  public String payload;

  public String status = "PENDING";
  public int attempts;
  public String lastError;
}
