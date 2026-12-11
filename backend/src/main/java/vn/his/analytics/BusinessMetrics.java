package vn.his.analytics;

import io.micrometer.core.instrument.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.his.billing.OnlinePaymentRepository;
import vn.his.shared.Store;

@Component
public class BusinessMetrics {

  private final Store store;
  private final OnlinePaymentRepository payments;
  private final AtomicReference<Map<String, Double>> snapshot =
    new AtomicReference<>(Map.of());

  public BusinessMetrics(
    Store store,
    OnlinePaymentRepository payments,
    MeterRegistry registry
  ) {
    this.store = store;
    this.payments = payments;
    for (String key : List.of(
      "his_encounters_active",
      "his_reception_today",
      "his_beds_used",
      "his_beds_capacity",
      "his_deposits_balance_vnd",
      "his_refunds_today_vnd",
      "his_metrics_collection_up",
      "his_sample_last_success_unixtime"
    ))
      gauge(registry, key, key, List.of());
    for (String room : List.of("Nội tổng hợp", "Ngoại tổng hợp", "Nhi", "Khác"))
      gauge(
        registry,
        "his_queue_waiting",
        "waiting:" + room,
        List.of(Tag.of("room", room))
      );
    for (String kind : List.of("LAB", "IMAGING", "PROCEDURE"))
      gauge(
        registry,
        "his_clinical_pending",
        "clinical:" + kind,
        List.of(Tag.of("kind", kind))
      );
    for (String method : List.of("CASH", "MOMO", "VNPAY", "BANK"))
      gauge(
        registry,
        "his_payments_today_vnd",
        "paid:" + method,
        List.of(Tag.of("method", method))
      );
    for (String provider : List.of("MOMO", "VNPAY"))
      gauge(
        registry,
        "his_online_pending",
        "online:" + provider,
        List.of(Tag.of("provider", provider))
      );
  }

  private void gauge(
    MeterRegistry registry,
    String name,
    String key,
    List<Tag> tags
  ) {
    Gauge.builder(name, snapshot, s -> s.get().getOrDefault(key, Double.NaN))
      .tags(tags)
      .description("HIS aggregate database snapshot; no patient identifiers")
      .register(registry);
  }

  public Map<String, Double> snapshot() {
    return snapshot.get();
  }

  @Scheduled(fixedDelay = 5000, initialDelay = 2000)
  @Transactional(readOnly = true)
  public void collect() {
    try {
      var encounters = store.encounters.findAll();
      var orders = store.clinicalOrders.findAll();
      var receipts = store.receipts.findAll();
      var online = payments.findAll();
      var active = encounters
        .stream()
        .filter(e -> !e.closed)
        .toList();
      var since = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))
        .atStartOfDay(ZoneId.of("Asia/Ho_Chi_Minh"))
        .toInstant();
      var values = new HashMap<String, Double>();
      values.put("his_encounters_active", (double) active.size());
      values.put(
        "his_reception_today",
        (double) encounters
          .stream()
          .filter(e -> !e.createdAt.isBefore(since))
          .count()
      );
      values.put(
        "his_beds_used",
        (double) active
          .stream()
          .filter(e -> e.bed != null && !e.bed.isBlank())
          .count()
      );
      values.put("his_beds_capacity", 6d);
      values.put(
        "his_deposits_balance_vnd",
        (double) active
          .stream()
          .mapToLong(e -> e.depositBalance)
          .sum()
      );
      var knownRooms = Set.of("Nội tổng hợp", "Ngoại tổng hợp", "Nhi");
      for (String room : List.of(
        "Nội tổng hợp",
        "Ngoại tổng hợp",
        "Nhi",
        "Khác"
      ))
        values.put(
          "waiting:" + room,
          (double) active
            .stream()
            .filter(
              e ->
                "WAITING".equals(e.status) &&
                (room.equals("Khác")
                  ? !knownRooms.contains(Objects.toString(e.room, ""))
                  : room.equals(e.room))
            )
            .count()
        );
      for (String kind : List.of("LAB", "IMAGING", "PROCEDURE"))
        values.put(
          "clinical:" + kind,
          (double) orders
            .stream()
            .filter(
              o ->
                kind.equals(o.kind) &&
                !Set.of("COMPLETED", "CANCELLED").contains(o.status)
            )
            .count()
        );
      for (String method : List.of("CASH", "MOMO", "VNPAY", "BANK"))
        values.put(
          "paid:" + method,
          (double) receipts
            .stream()
            .filter(
              r ->
                "PAYMENT".equals(r.type) &&
                method.equals(r.method) &&
                !r.createdAt.isBefore(since)
            )
            .mapToLong(r -> r.amount)
            .sum()
        );
      values.put(
        "his_refunds_today_vnd",
        (double) receipts
          .stream()
          .filter(
            r -> "SERVICE_REFUND".equals(r.type) && !r.createdAt.isBefore(since)
          )
          .mapToLong(r -> Math.abs(r.amount))
          .sum()
      );
      for (String provider : List.of("MOMO", "VNPAY"))
        values.put(
          "online:" + provider,
          (double) online
            .stream()
            .filter(
              p ->
                provider.equals(p.provider) &&
                Set.of("CREATING", "PENDING", "REVIEW").contains(p.status)
            )
            .count()
        );
      values.put("his_metrics_collection_up", 1d);
      values.put(
        "his_sample_last_success_unixtime",
        (double) Instant.now().getEpochSecond()
      );
      snapshot.set(Map.copyOf(values));
    } catch (RuntimeException ex) {
      var values = new HashMap<>(snapshot.get());
      values.put("his_metrics_collection_up", 0d);
      snapshot.set(Map.copyOf(values));
    }
  }
}
