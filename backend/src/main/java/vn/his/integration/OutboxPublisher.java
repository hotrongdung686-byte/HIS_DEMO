package vn.his.integration;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.his.shared.Store;

@Component
@ConditionalOnProperty(name = "his.integrations-enabled", havingValue = "true")
public class OutboxPublisher {

  private final Store s;
  private final RabbitTemplate rabbit;

  public OutboxPublisher(Store s, RabbitTemplate rabbit) {
    this.s = s;
    this.rabbit = rabbit;
  }

  @Scheduled(fixedDelay = 10000)
  @Transactional
  public void publish() {
    for (var e : s.integrationEvents.findAll()) {
      if (!e.status.equals("PENDING") || e.attempts >= 5) continue;
      try {
        e.attempts++;
        var message = new org.springframework.amqp.core.Message(
          e.payload.getBytes(java.nio.charset.StandardCharsets.UTF_8)
        );
        message.getMessageProperties().setMessageId(e.id.toString());
        message.getMessageProperties().setHeader("eventType", e.eventType);
        message.getMessageProperties().setContentType("application/json");
        var correlation =
          new org.springframework.amqp.rabbit.connection.CorrelationData(
            e.id.toString()
          );
        rabbit.convertAndSend("his.events", e.eventType, message, correlation);
        var confirm = correlation
          .getFuture()
          .get(5, java.util.concurrent.TimeUnit.SECONDS);
        if (!confirm.isAck()) throw new IllegalStateException("Broker nack");
        e.status = "SENT";
        e.lastError = null;
      } catch (Exception ex) {
        e.lastError = "Broker không nhận sự kiện";
      }
    }
  }
}
