package vn.his.insurance;

/** Chính sách mô phỏng đào tạo; không thay thế quyết định giám định BHYT. */
public final class DemoInsurancePolicy {

  private DemoInsurancePolicy() {}

  public static long covered(
    String payer,
    int percent,
    long servicePrice,
    long coveredPrice
  ) {
    return "BHYT".equals(payer)
      ? (Math.min(servicePrice, coveredPrice) * percent) / 100
      : 0;
  }
}
