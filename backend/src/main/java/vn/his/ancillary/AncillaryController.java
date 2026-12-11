package vn.his.ancillary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.his.clinical.ClinicalOrderService;

@RestController
@RequestMapping("/api/orders")
public class AncillaryController {

  private final ClinicalOrderService orders;

  public AncillaryController(ClinicalOrderService orders) {
    this.orders = orders;
  }

  @PostMapping("/{id}/advance")
  public void advance(
    @PathVariable Long id,
    @RequestBody Map<String, String> i
  ) {
    orders.advance(id, i.get("resultText"));
  }
}
