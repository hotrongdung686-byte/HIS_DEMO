package vn.his.shared;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.*;
import vn.his.shared.model.StockItem;

/**
 * Ensures every medication and medical supply in {@link Catalog#STOCK_ITEMS} exists across
 * MAIN, PHARMACY, and WARD warehouses without modifying or deleting existing records.
 */
@Configuration
@Profile("!test")
public class StockCatalogSeeder {

  @Bean
  @org.springframework.core.annotation.Order(10)
  CommandLineRunner ensureStockCatalog(Store s) {
    return args -> {
      var existing = s.stockItems.findAll();
      for (var def : Catalog.STOCK_ITEMS) {
        for (String warehouse : new String[] { "MAIN", "PHARMACY", "WARD" }) {
          boolean present = existing
            .stream()
            .anyMatch(
              i -> def.code().equals(i.code) && warehouse.equals(i.warehouse)
            );
          if (present) continue;
          var item = new StockItem();
          item.code = def.code();
          item.name = def.name();
          item.unit = def.unit();
          item.warehouse = warehouse;
          item.quantity = switch (warehouse) {
            case "MAIN" -> def.mainQty();
            case "PHARMACY" -> def.pharmacyQty();
            default -> def.wardQty();
          };
          item.lot = def.lot();
          item.expires = def.expires();
          s.stockItems.save(item);
        }
      }
    };
  }
}
