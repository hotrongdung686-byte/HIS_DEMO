package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_stockitem")
public class StockItem {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public String code;
  public String name;
  public String unit;
  public String warehouse;
  public int quantity;
  public String lot;
  public String expires;
}
