package vn.his.assistant;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.time.Instant;
import java.util.*;

/** Converts provider SSE into a small, application-owned streaming protocol. */
public final class GeminiStreamRelay {

  @FunctionalInterface
  public interface Sink {
    void send(Map<String, Object> event) throws IOException;
  }

  private GeminiStreamRelay() {}

  public static void relay(BufferedReader reader, ObjectMapper json, Sink sink)
    throws IOException {
    var frame = new StringBuilder();
    int[] length = { 0 };
    String line;
    while ((line = reader.readLine()) != null) {
      if (line.isEmpty()) {
        if (!frame.isEmpty()) {
          if (emit(frame.toString(), json, sink, length)) return;
          frame.setLength(0);
        }
      } else if (line.startsWith("data:")) {
        frame.append(line.substring(5).stripLeading()).append('\n');
        if (frame.length() > 200000) throw new IOException(
          "Provider frame exceeded limit"
        );
      }
    }
    if (!frame.isEmpty() && emit(frame.toString(), json, sink, length)) return;
    throw new IOException("Provider stream ended before completion");
  }

  private static boolean emit(
    String data,
    ObjectMapper json,
    Sink sink,
    int[] length
  ) throws IOException {
    if (data.trim().equals("[DONE]")) throw new IOException(
      "Missing completion result"
    );
    var root = json.readTree(data);
    if (
      root.has("error") || root.path("promptFeedback").has("blockReason")
    ) throw new IOException("Provider declined response");
    var candidate = root.path("candidates").path(0);
    String finish = candidate.path("finishReason").asText("");
    if (
      !finish.isEmpty() && !List.of("STOP", "MAX_TOKENS").contains(finish)
    ) throw new IOException("Provider response incomplete");
    for (var part : candidate.path("content").path("parts")) {
      if (part.path("thought").asBoolean(false)) continue;
      String delta = part.path("text").asText("");
      if (delta.isEmpty()) continue;
      length[0] += delta.length();
      if (length[0] > 20000) throw new IOException(
        "Provider output exceeded limit"
      );
      sink.send(Map.of("type", "delta", "text", delta));
    }
    if (finish.isEmpty()) return false;
    if (length[0] == 0) throw new IOException("Empty provider answer");
    if (finish.equals("MAX_TOKENS")) sink.send(
      Map.of(
        "type",
        "delta",
        "text",
        "\n\n_Câu trả lời đã đạt giới hạn độ dài. Bạn có thể nhắn “Tiếp tục”._"
      )
    );
    sink.send(Map.of("type", "done", "asOf", Instant.now().toString()));
    return true;
  }
}
