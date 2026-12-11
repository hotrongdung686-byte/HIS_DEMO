package vn.his;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import vn.his.insurance.CardBenefit;

class InsuranceCardTest {

  @Test
  void readsOnlyThePrintedLegacyBenefitMarker() {
    assertEquals(80, CardBenefit.legacyPercent("dn 4 79 0000000001"));
    assertEquals(95, CardBenefit.legacyPercent("HT3790000000001"));
    assertEquals(100, CardBenefit.legacyPercent("TE1790000000001"));
    assertEquals(100, CardBenefit.legacyPercent("HN2790000000001"));
    assertEquals(100, CardBenefit.legacyPercent("QN5790000000001"));
  }

  @Test
  void modernIdentifierOrMalformedCardNeverInventsABenefit() {
    assertNull(CardBenefit.legacyPercent("1234567890"));
    assertNull(CardBenefit.legacyPercent("DN6790000000001"));
    assertNull(CardBenefit.legacyPercent("DN4000000000001"));
    assertNull(CardBenefit.legacyPercent(null));
  }
}
