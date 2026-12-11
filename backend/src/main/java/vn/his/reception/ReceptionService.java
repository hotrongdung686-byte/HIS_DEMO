package vn.his.reception;

import static vn.his.shared.EncounterSupport.check;

import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.clinical.ClinicalOrderService;
import vn.his.insurance.CardBenefit;
import vn.his.shared.EncounterSupport;
import vn.his.shared.model.Encounter;

@Service
@Transactional
public class ReceptionService {

  private final EncounterSupport support;
  private final ClinicalOrderService orders;

  public ReceptionService(
    EncounterSupport support,
    ClinicalOrderService orders
  ) {
    this.support = support;
    this.orders = orders;
  }

  public Encounter register(
    Long pid,
    String payer,
    int percent,
    String room,
    boolean priority
  ) {
    support.access().require("RECEPTION");
    var p = support
      .store()
      .patients.locked(pid)
      .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy NB"));
    check(
      !support.store().encounters.existsByPatientIdAndClosedFalse(pid),
      "NB đang có đợt khám chưa kết thúc"
    );
    check(List.of("SELF", "BHYT").contains(payer), "Đối tượng không hợp lệ");
    if ("BHYT".equals(payer)) {
      var printedPercent = CardBenefit.legacyPercent(p.insuranceNumber);
      if (printedPercent != null) percent = printedPercent;
      check(
        List.of(80, 95, 100).contains(percent),
        "Mức hưởng demo: 80,95,100"
      );
      check(
        p.insuranceNumber != null && !p.insuranceNumber.isBlank(),
        "Cần thông tin thẻ BHYT"
      );
      check(
        p.insuranceUntil != null &&
          !LocalDate.parse(p.insuranceUntil).isBefore(LocalDate.now()),
        "Thẻ BHYT hết hạn hoặc thiếu hạn thẻ"
      );
    }
    var e = new Encounter();
    e.patientId = pid;
    e.patientName = p.name;
    e.payer = payer;
    e.insurancePercent = "BHYT".equals(payer) ? percent : 0;
    e.room = room;
    e.priority = priority;
    e.cardHeld = "BHYT".equals(payer);
    support.store().encounters.save(e);
    orders.order(e.id, "EXAM");
    support.audit("Tiếp nhận / lấy số khám", e.id);
    return e;
  }
}
