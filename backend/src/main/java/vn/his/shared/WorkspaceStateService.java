package vn.his.shared;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.model.*;

@Service
@Transactional(readOnly = true)
public class WorkspaceStateService {

  private final Store s;
  private final Access access;

  public WorkspaceStateService(Store s, Access access) {
    this.s = s;
    this.access = access;
  }

  public Map<String, Object> state() {
    var encounterMap = new LinkedHashMap<Long, Encounter>();
    for (var e : s.encounters.findByClosedFalse()) {
      encounterMap.put(e.id, e);
    }
    for (var e : s.encounters.findTop50ByClosedTrueOrderByIdDesc()) {
      encounterMap.putIfAbsent(e.id, e);
    }
    var encounters = new ArrayList<>(encounterMap.values());
    var encounterIds = encounterMap.keySet();

    var orders = encounterIds.isEmpty()
      ? List.<ClinicalOrder>of()
      : s.clinicalOrders.findByEncounterIdIn(encounterIds);
    var prescriptions = encounterIds.isEmpty()
      ? List.<Prescription>of()
      : s.prescriptions.findByEncounterIdIn(encounterIds);

    boolean canSeeBilling = access.hasAnyRole(
      "CASHIER",
      "RECEPTION",
      "DOCTOR",
      "TECHNICIAN"
    );
    var receipts =
      canSeeBilling && !encounterIds.isEmpty()
        ? s.receipts.findByEncounterIdIn(encounterIds)
        : List.<Receipt>of();
    var refunds =
      canSeeBilling && !encounterIds.isEmpty()
        ? s.refundRequests.findByEncounterIdIn(encounterIds)
        : List.<RefundRequest>of();

    var bookedAppointments = s.appointments.findByStatus("BOOKED");
    var appointmentMap = new LinkedHashMap<Long, Appointment>();
    for (var a : bookedAppointments) {
      appointmentMap.put(a.id, a);
    }
    for (var a : s.appointments.findTop50ByOrderByIdDesc()) {
      appointmentMap.putIfAbsent(a.id, a);
    }
    var appointments = new ArrayList<>(appointmentMap.values());

    var patientIds = new LinkedHashSet<Long>();
    for (var e : encounters) {
      if (e.patientId != null) patientIds.add(e.patientId);
    }
    for (var a : bookedAppointments) {
      if (a.patientId != null) patientIds.add(a.patientId);
    }
    var patientMap = new LinkedHashMap<Long, Patient>();
    if (!patientIds.isEmpty()) {
      for (var p : s.patients.findAllById(patientIds)) {
        patientMap.put(p.id, p);
      }
    }
    if (access.hasAnyRole("RECEPTION")) {
      for (var p : s.patients.findTop200ByOrderByIdDesc()) {
        patientMap.putIfAbsent(p.id, p);
      }
    }
    var patients = new ArrayList<>(patientMap.values());

    var stock = s.stockItems.findAll();
    var transfers = access.hasAnyRole("PHARMACIST", "NURSE")
      ? s.stockTransfers.findAll()
      : List.<StockTransfer>of();

    var audit = access.isAdmin()
      ? s.auditEntrys.findTop100ByOrderByIdDesc()
      : encounterIds.isEmpty()
        ? List.<AuditEntry>of()
        : s.auditEntrys.findTop50ByEncounterIdInOrderByIdDesc(encounterIds);

    var events = access.isAdmin()
      ? s.integrationEvents.findTop100ByOrderByIdDesc()
      : List.<IntegrationEvent>of();

    return Map.ofEntries(
      Map.entry("patients", patients),
      Map.entry("encounters", encounters),
      Map.entry("orders", orders),
      Map.entry("receipts", receipts),
      Map.entry("refunds", refunds),
      Map.entry("prescriptions", prescriptions),
      Map.entry("stock", stock),
      Map.entry("transfers", transfers),
      Map.entry("appointments", appointments),
      Map.entry("audit", audit),
      Map.entry("events", events)
    );
  }
}
