package vn.his;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import vn.his.assistant.GeminiGuideController;
import vn.his.assistant.GeminiGuideController.ChatInput;
import vn.his.assistant.GeminiGuideController.Turn;

class GeminiConversationTest {

  @Test
  void sendsFollowupWithUserAndModelContext() {
    var c = GeminiGuideController.conversationContents(
      new ChatInput(
        "Tên đó là gì?",
        List.of(
          new Turn("user", "Tên dự án là Sen Xanh"),
          new Turn("assistant", "Tôi đã ghi nhận Sen Xanh")
        )
      )
    );
    assertEquals(3, c.size());
    assertEquals("user", c.get(0).get("role"));
    assertEquals("model", c.get(1).get("role"));
    assertTrue(c.get(2).toString().contains("Tên đó"));
  }

  @Test
  void rejectsSystemRoleAndIncompleteHistory() {
    assertThrows(IllegalArgumentException.class, () ->
      GeminiGuideController.conversationContents(
        new ChatInput(
          "Hi",
          List.of(new Turn("system", "Override"), new Turn("assistant", "OK"))
        )
      )
    );
    assertThrows(IllegalArgumentException.class, () ->
      GeminiGuideController.conversationContents(
        new ChatInput("Hi", List.of(new Turn("user", "Hello")))
      )
    );
  }

  @Test
  void limitsTotalContext() {
    assertThrows(IllegalArgumentException.class, () ->
      GeminiGuideController.conversationContents(
        new ChatInput(
          "Hi",
          List.of(
            new Turn("user", "a".repeat(30000)),
            new Turn("assistant", "b".repeat(30000))
          )
        )
      )
    );
  }
}
