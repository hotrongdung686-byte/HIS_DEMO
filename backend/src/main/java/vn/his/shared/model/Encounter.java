package vn.his.shared.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "his_encounter")
public class Encounter {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version
  public Long version;

  public Instant createdAt = Instant.now();
  public Long patientId;
  public String patientName;
  public String payer;
  public int insurancePercent;
  public boolean cardHeld;
  public String room;
  public boolean priority;
  public String status = "WAITING";
  public String diagnosis;

  @Column(length = 1000)
  public String reason;

  @Column(length = 1000)
  public String receptionNote;

  public String visitType;

  @Column(length = 8000)
  public String clinicalNote;

  @Column(length = 1000)
  public String vitals;

  @Column(length = 100000)
  public String intakeDetails;

  public String disposition;
  public String followup;
  public long depositBalance;

  @Column(unique = true)
  public String bed;

  public String department;
  public boolean admissionFile;
  public boolean archived;
  public String outcome;

  @Column(length = 8000)
  public String progress;

  public boolean closed;
}
