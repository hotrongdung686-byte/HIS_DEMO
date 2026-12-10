package vn.his.portal;

import jakarta.persistence.*;

@Entity
public class PortalAccount {

  @Id
  public String username;

  @Column(nullable = false)
  public Long patientId;

  public PortalAccount() {}

  public PortalAccount(String username, Long patientId) {
    this.username = username;
    this.patientId = patientId;
  }
}
