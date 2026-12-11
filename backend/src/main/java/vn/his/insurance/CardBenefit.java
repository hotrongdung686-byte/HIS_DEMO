package vn.his.insurance;

import java.util.Locale;

/** Reads the benefit marker printed on a legacy card; this is NOT a BHXH eligibility check. */
public final class CardBenefit {

  private CardBenefit() {}

  public static Integer legacyPercent(String raw) {
    if (raw == null) return null;
    String card = raw.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    if (
      !card.matches("[A-Z]{2}[1-5]\\d{12}") || card.substring(3, 5).equals("00")
    ) return null;
    return switch (card.charAt(2)) {
      case '3' -> 95;
      case '4' -> 80;
      default -> 100;
    };
  }
}
