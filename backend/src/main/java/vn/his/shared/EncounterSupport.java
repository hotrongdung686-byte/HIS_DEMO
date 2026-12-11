package vn.his.shared;

import java.util.List;
import org.springframework.stereotype.Component;
import vn.his.shared.model.AuditEntry;
import vn.his.shared.model.ClinicalOrder;
import vn.his.shared.model.Encounter;
import vn.his.shared.model.IntegrationEvent;

@Component
public class EncounterSupport {

  private final Store s;
  private final Access access;
  private final LiveEvents live;

  public EncounterSupport(Store s, Access access, LiveEvents live) {
    this.s = s;
    this.access = access;
    this.live = live;
  }

  public Store store() {
    return s;
  }

  public Access access() {
    return access;
  }

  public static void check(boolean ok, String msg) {
    if (!ok) throw new IllegalArgumentException(msg);
  }

  public Encounter encounter(Long id) {
    return s.encounters
      .locked(id)
      .orElseThrow(() ->
        new IllegalArgumentException("Không tìm thấy đợt khám")
      );
  }

  public Encounter active(Long id) {
    var e = encounter(id);
    check(!e.closed, "Đợt khám đã kết thúc");
    return e;
  }

  public List<ClinicalOrder> orders(Long id) {
    return s.clinicalOrders.findByEncounterId(id);
  }

  public void audit(String action, Long id) {
    var a = new AuditEntry();
    a.actor = access.actor();
    a.action = action;
    a.encounterId = id;
    s.auditEntrys.save(a);
    live.changedAfterCommit();
  }

  public void event(String type, Long id, String payload) {
    var e = new IntegrationEvent();
    e.eventType = type;
    e.encounterId = id;
    e.payload = payload;
    s.integrationEvents.save(e);
  }
}
