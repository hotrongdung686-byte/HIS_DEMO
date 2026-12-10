package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_stocktransfer")
public class StockTransfer {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long fromItemId;
  public Long toItemId;
  public int quantity;
  public String status = "PENDING";
}
