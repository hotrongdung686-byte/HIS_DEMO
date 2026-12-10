package vn.his.shared;

import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Component
public class LiveEvents {

  private final CopyOnWriteArrayList<SseEmitter> clients =
    new CopyOnWriteArrayList<>();

  public SseEmitter subscribe() {
    var e = new SseEmitter(60000L);
    clients.add(e);
    e.onCompletion(() -> clients.remove(e));
    e.onTimeout(() -> clients.remove(e));
    try {
      e.send(SseEmitter.event().name("ready").data("connected"));
    } catch (Exception x) {
      clients.remove(e);
    }
    return e;
  }

  public void changedAfterCommit() {
    if (
      TransactionSynchronizationManager.isSynchronizationActive()
    ) TransactionSynchronizationManager.registerSynchronization(
      new TransactionSynchronization() {
        public void afterCommit() {
          send();
        }
      }
    );
    else send();
  }

  private void send() {
    clients.forEach(e -> {
      try {
        e.send(SseEmitter.event().name("changed").data("refresh"));
      } catch (Exception x) {
        clients.remove(e);
      }
    });
  }
}
