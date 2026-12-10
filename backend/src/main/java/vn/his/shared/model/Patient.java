package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_patient")
public class Patient {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public String name;
  public int birthYear;
  public String sex;
  public String phone;
  public String allergy;
  public String insuranceNumber;
  public String insuranceUntil;
  public String birthDate;

  @Column(length = 500)
  public String address;

  public String nationalId;
  public String occupation;
  public String guardian;
  public String nationality;
}
