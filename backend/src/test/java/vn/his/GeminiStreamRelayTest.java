package vn.his;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import vn.his.assistant.GeminiStreamRelay;

class GeminiStreamRelayTest {

  final ObjectMapper json = new ObjectMapper();

  String chunk(String text, String finish) throws Exception {
    return (
      "data: " +
      json.writeValueAsString(
        Map.of(
          "candidates",
          List.of(
            Map.of(
              "content",
              Map.of("parts", List.of(Map.of("text", text))),
              "finishReason",
              finish
            )
          )
        )
      ) +
      "\n\n"
    );
  }

  @Test
  void forwardsChunksBeforeTheNextProviderReadAndExcludesThoughts()
    throws Exception {
    var events = new ArrayList<Map<String, Object>>();
    String hidden =
      "data: {\"candidates\":[{\"content\":{\"parts\":[{\"thought\":true,\"text\":\"PRIVATE THOUGHT\"}]}}]}\n\n";
    String first = chunk("Xin chào", "");
    var reader = new BufferedReader(
      new StringReader(first + hidden + chunk(" bạn", "STOP"))
    ) {
      int lines = 0;

      @Override
      public String readLine() throws IOException {
        if (lines++ == 2) assertEquals(
          "Xin chào",
          events.getFirst().get("text")
        );
        return super.readLine();
      }
    };
    GeminiStreamRelay.relay(reader, json, events::add);
    assertEquals(
      List.of("delta", "delta", "done"),
      events
        .stream()
        .map(e -> e.get("type"))
        .toList()
    );
    assertFalse(events.toString().contains("PRIVATE THOUGHT"));
  }

  @Test
  void incompleteOrBlockedResponsesNeverEmitDone() throws Exception {
    for (var body : List.of(
      chunk("partial", ""),
      chunk("blocked", "SAFETY"),
      "data: {\"error\":{\"message\":\"SECRET\"}}\n\n"
    )) {
      var events = new ArrayList<Map<String, Object>>();
      assertThrows(IOException.class, () ->
        GeminiStreamRelay.relay(
          new BufferedReader(new StringReader(body)),
          json,
          events::add
        )
      );
      assertFalse(events.toString().contains("done"));
      assertFalse(events.toString().contains("SECRET"));
    }
  }

  @Test
  void disconnectStopsReadingProviderResponse() throws Exception {
    var reader = new BufferedReader(
      new StringReader(chunk("first", "") + chunk("second", "STOP"))
    );
    assertThrows(IOException.class, () ->
      GeminiStreamRelay.relay(reader, json, event -> {
        throw new IOException("Client gone");
      })
    );
  }
}
