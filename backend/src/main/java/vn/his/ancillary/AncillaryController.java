package vn.his.ancillary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;
import vn.his.shared.model.*;

@RestController
@RequestMapping("/api/orders")
public class AncillaryController {

  private final Workflow w;

  public AncillaryController(Workflow w) {
    this.w = w;
  }

  @PostMapping("/{id}/advance")
  public void advance(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    w.advance(id, i.get("resultText"));
  }
}
