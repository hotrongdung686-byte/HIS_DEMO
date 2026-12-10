package vn.his.shared;

import org.springframework.stereotype.Component;
import vn.his.shared.repo.*;

@Component
public class Store {

  public final PatientRepository patients;
  public final EncounterRepository encounters;
  public final ClinicalOrderRepository clinicalOrders;
  public final ReceiptRepository receipts;
  public final RefundRequestRepository refundRequests;
  public final PrescriptionRepository prescriptions;
  public final StockItemRepository stockItems;
  public final StockTransferRepository stockTransfers;
  public final AppointmentRepository appointments;
  public final AuditEntryRepository auditEntrys;
  public final IntegrationEventRepository integrationEvents;

  public Store(
    PatientRepository patients,
    EncounterRepository encounters,
    ClinicalOrderRepository clinicalOrders,
    ReceiptRepository receipts,
    RefundRequestRepository refundRequests,
    PrescriptionRepository prescriptions,
    StockItemRepository stockItems,
    StockTransferRepository stockTransfers,
    AppointmentRepository appointments,
    AuditEntryRepository auditEntrys,
    IntegrationEventRepository integrationEvents
  ) {
    this.patients = patients;
    this.encounters = encounters;
    this.clinicalOrders = clinicalOrders;
    this.receipts = receipts;
    this.refundRequests = refundRequests;
    this.prescriptions = prescriptions;
    this.stockItems = stockItems;
    this.stockTransfers = stockTransfers;
    this.appointments = appointments;
    this.auditEntrys = auditEntrys;
    this.integrationEvents = integrationEvents;
  }
}
