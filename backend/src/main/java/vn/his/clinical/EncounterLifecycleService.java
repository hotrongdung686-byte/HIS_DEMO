package vn.his.clinical;

import static vn.his.shared.EncounterSupport.check;

import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.his.billing.BillingService;
import vn.his.shared.EncounterSupport;
import vn.his.shared.repo.CareTaskRepository;

@Service
@Transactional
public class EncounterLifecycleService {

  private final EncounterSupport support;
  private final BillingService billing;
  private final CareTaskRepository care;

  public EncounterLifecycleService(
    EncounterSupport support,
    BillingService billing,
    CareTaskRepository care
  ) {
    this.support = support;
    this.billing = billing;
    this.care = care;
  }

  public void close(Long id, String outcome) {
    support.access().require("DOCTOR");
    var e = support.active(id);
    billing.assertNoOnlinePayment(id);
    check(
      !Set.of("ADMISSION_ORDERED", "ADMISSION_READY").contains(e.status),
      "NB đang có chỉ định nhập viện chưa hoàn tất; cập nhật hướng xử trí trước khi kết thúc"
    );
    check(
      support
        .orders(id)
        .stream()
        .allMatch(
          o ->
            o.status.equals("CANCELLED") ||
            (o.receiptId != null && o.status.equals("COMPLETED"))
        ),
      "Còn dịch vụ chưa hoàn tất/thanh toán"
    );
    check(e.depositBalance == 0, "Còn số dư tạm ứng");
    check(
      !support
        .store()
        .prescriptions.existsByEncounterIdAndStatus(id, "PENDING"),
      "Còn đơn chưa cấp"
    );
    check(
      !support
        .store()
        .refundRequests.existsByEncounterIdAndStatus(id, "PENDING"),
      "Còn yêu cầu hoàn"
    );
    check(!e.cardHeld, "Cần trả thẻ BHYT");
    check(
      !care.existsByEncounterIdAndStatusNot(id, "COMPLETED"),
      "Còn phiếu chăm sóc/hỗ trợ chưa hoàn tất"
    );
    e.closed = true;
    e.outcome = outcome;
    e.status = "CLOSED";
    e.bed = null;
    support.audit("Kết thúc đợt / " + outcome, id);
    support.event("ENCOUNTER_CLOSED", id, "{}");
  }
}
