package vn.his.shared;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.billing.BillingService;
import vn.his.clinical.ClinicalOrderService;
import vn.his.clinical.EncounterLifecycleService;
import vn.his.pharmacy.PharmacyService;
import vn.his.reception.ReceptionService;
import vn.his.shared.model.*;

/**
 * Compatibility facade delegating to modular domain services.
 * Prefer injecting {@link ReceptionService}, {@link BillingService},
 * {@link ClinicalOrderService}, {@link PharmacyService},
 * {@link EncounterLifecycleService}, or {@link EncounterSupport} directly.
 */
@Service
@Transactional
public class Workflow {

  public final Store s;
  public final Access access;
  private final EncounterSupport support;
  private final WorkspaceStateService workspaceState;
  private final ReceptionService reception;
  private final BillingService billing;
  private final ClinicalOrderService clinicalOrders;
  private final PharmacyService pharmacy;
  private final EncounterLifecycleService lifecycle;

  public Workflow(
    EncounterSupport support,
    WorkspaceStateService workspaceState,
    ReceptionService reception,
    BillingService billing,
    ClinicalOrderService clinicalOrders,
    PharmacyService pharmacy,
    EncounterLifecycleService lifecycle
  ) {
    this.support = support;
    this.workspaceState = workspaceState;
    this.reception = reception;
    this.billing = billing;
    this.clinicalOrders = clinicalOrders;
    this.pharmacy = pharmacy;
    this.lifecycle = lifecycle;
    this.s = support.store();
    this.access = support.access();
  }

  public Store store() {
    return support.store();
  }

  public Access access() {
    return support.access();
  }

  public static void check(boolean ok, String msg) {
    EncounterSupport.check(ok, msg);
  }

  /** @deprecated dùng {@link EncounterSupport#encounter(Long)} */
  @Deprecated
  public Encounter encounter(Long id) {
    return support.encounter(id);
  }

  /** @deprecated dùng {@link EncounterSupport#active(Long)} */
  @Deprecated
  public Encounter active(Long id) {
    return support.active(id);
  }

  /** @deprecated dùng {@link EncounterSupport#orders(Long)} */
  @Deprecated
  public List<ClinicalOrder> orders(Long id) {
    return support.orders(id);
  }

  /** @deprecated dùng {@link EncounterSupport#audit(String, Long)} */
  @Deprecated
  public void audit(String action, Long id) {
    support.audit(action, id);
  }

  /** @deprecated dùng {@link EncounterSupport#event(String, Long, String)} */
  @Deprecated
  public void event(String type, Long id, String payload) {
    support.event(type, id, payload);
  }

  /** @deprecated dùng {@link WorkspaceStateService#state()} */
  @Deprecated
  public Map<String, Object> state() {
    return workspaceState.state();
  }

  /** @deprecated dùng {@link ClinicalOrderService#benefit(Encounter, long, long)} */
  @Deprecated
  public long benefit(Encounter e, long price, long covered) {
    return clinicalOrders.benefit(e, price, covered);
  }

  /** @deprecated dùng {@link ClinicalOrderService#order(Long, String)} */
  @Deprecated
  public ClinicalOrder order(Long encounterId, String code) {
    return clinicalOrders.order(encounterId, code);
  }

  /** @deprecated dùng {@link ReceptionService#register(Long, String, int, String, boolean)} */
  @Deprecated
  public Encounter register(
    Long pid,
    String payer,
    int percent,
    String room,
    boolean priority
  ) {
    return reception.register(pid, payer, percent, room, priority);
  }

  /** @deprecated dùng {@link BillingService#receipt(Encounter, String, long, String, String)} */
  @Deprecated
  public Receipt receipt(
    Encounter e,
    String type,
    long amount,
    String method,
    String reason
  ) {
    return billing.receipt(e, type, amount, method, reason);
  }

  /** @deprecated dùng {@link BillingService#deposit(Long, long, String)} */
  @Deprecated
  public void deposit(Long id, long amount, String method) {
    billing.deposit(id, amount, method);
  }

  /** @deprecated dùng {@link BillingService#returnDeposit(Long, String)} */
  @Deprecated
  public void returnDeposit(Long id, String reason) {
    billing.returnDeposit(id, reason);
  }

  /** @deprecated dùng {@link BillingService#pay(Long, int, long, long, String, String)} */
  @Deprecated
  public Receipt pay(
    Long id,
    int percent,
    long sponsor,
    long other,
    String source,
    String method
  ) {
    return billing.pay(id, percent, sponsor, other, source, method);
  }

  /** @deprecated dùng {@link BillingService#assertNoOnlinePayment(Long)} */
  @Deprecated
  public void assertNoOnlinePayment(Long id) {
    billing.assertNoOnlinePayment(id);
  }

  /** @deprecated dùng {@link BillingService#settlePayment(Encounter, List, int, long, long, String, String)} */
  @Deprecated
  public Receipt settlePayment(
    Encounter e,
    List<ClinicalOrder> list,
    int percent,
    long sponsor,
    long other,
    String source,
    String method
  ) {
    return billing.settlePayment(
      e,
      list,
      percent,
      sponsor,
      other,
      source,
      method
    );
  }

  /** @deprecated dùng {@link BillingService#refund(Long, String)} */
  @Deprecated
  public RefundRequest refund(Long oid, String reason) {
    return billing.refund(oid, reason);
  }

  /** @deprecated dùng {@link BillingService#approveRefund(Long)} */
  @Deprecated
  public void approveRefund(Long rid) {
    billing.approveRefund(rid);
  }

  /** @deprecated dùng {@link ClinicalOrderService#advance(Long, String)} */
  @Deprecated
  public void advance(Long oid, String result) {
    clinicalOrders.advance(oid, result);
  }

  /** @deprecated dùng {@link PharmacyService#prescribe(Long, int, String)} */
  @Deprecated
  public void prescribe(Long id, int qty, String instruction) {
    pharmacy.prescribe(id, qty, instruction);
  }

  /** @deprecated dùng {@link PharmacyService#prescribe(Long, String, int, String)} */
  @Deprecated
  public void prescribe(Long id, String drugCode, int qty, String instruction) {
    pharmacy.prescribe(id, drugCode, qty, instruction);
  }

  /** @deprecated dùng {@link PharmacyService#dispense(Long)} */
  @Deprecated
  public void dispense(Long rid) {
    pharmacy.dispense(rid);
  }

  /** @deprecated dùng {@link ClinicalOrderService#cancelUnpaidOrders(Long, String)} */
  @Deprecated
  public int cancelUnpaidOrders(Long encounterId, String reason) {
    return clinicalOrders.cancelUnpaidOrders(encounterId, reason);
  }

  /** @deprecated dùng {@link EncounterLifecycleService#close(Long, String)} */
  @Deprecated
  public void close(Long id, String outcome) {
    lifecycle.close(id, outcome);
  }
}
