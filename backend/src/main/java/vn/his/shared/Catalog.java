package vn.his.shared;

import java.util.*;

/**
 * Unified simulated catalog of clinical services, medications, and medical supplies
 * for graduation-project demonstration. Preserves all legacy codes (EXAM, CBC, US, XR, SURGERY, DEMO-A).
 */
public final class Catalog {

  private Catalog() {}

  public record ServiceDef(
    String code,
    String name,
    String kind,
    long price,
    long covered
  ) {}

  public record StockDef(
    String code,
    String name,
    String category,
    String unit,
    int mainQty,
    int pharmacyQty,
    int wardQty,
    String lot,
    String expires
  ) {}

  public static final List<ServiceDef> SERVICES = List.of(
    // Khám bệnh (EXAM)
    new ServiceDef("EXAM", "Khám nội tổng hợp", "EXAM", 100000, 50000),
    new ServiceDef("EXAM-SURG", "Khám ngoại tổng hợp", "EXAM", 110000, 50000),
    new ServiceDef("EXAM-PED", "Khám nhi khoa", "EXAM", 110000, 50000),
    new ServiceDef("EXAM-ENT", "Khám Tai - Mũi - Họng", "EXAM", 120000, 55000),
    new ServiceDef("EXAM-OB", "Khám Sản - Phụ khoa", "EXAM", 130000, 60000),
    // Xét nghiệm (LAB)
    new ServiceDef("CBC", "Công thức máu (CBC)", "LAB", 50000, 40000),
    new ServiceDef(
      "BIO-18",
      "Sinh hóa máu (Gan, Thận, Mỡ máu)",
      "LAB",
      180000,
      120000
    ),
    new ServiceDef("GLU", "Định lượng Glucose máu đói", "LAB", 45000, 35000),
    new ServiceDef(
      "URINE",
      "Tổng phân tích nước tiểu 10 thông số",
      "LAB",
      55000,
      40000
    ),
    new ServiceDef(
      "RAPID-FLU",
      "Test nhanh Cúm A/B hoặc Sốt xuất huyết",
      "LAB",
      120000,
      0
    ),
    // Chẩn đoán hình ảnh & thăm dò chức năng (IMAGING)
    new ServiceDef("US", "Siêu âm bụng tổng quát", "IMAGING", 150000, 100000),
    new ServiceDef(
      "XR",
      "X-quang ngực thẳng kỹ thuật số",
      "IMAGING",
      120000,
      80000
    ),
    new ServiceDef(
      "ECG",
      "Điện tâm đồ (ECG 12 chuyển đạo)",
      "IMAGING",
      90000,
      60000
    ),
    new ServiceDef(
      "ENT-ENDO",
      "Nội soi Tai - Mũi - Họng ống mềm",
      "IMAGING",
      220000,
      120000
    ),
    new ServiceDef(
      "CT-BRAIN",
      "Chụp CT Scanner sọ não không cản quang",
      "IMAGING",
      950000,
      600000
    ),
    // Thủ thuật (PROCEDURE)
    new ServiceDef(
      "SURGERY",
      "Thủ thuật tiểu phẫu mô phỏng",
      "PROCEDURE",
      1000000,
      600000
    ),
    new ServiceDef(
      "DRESSING",
      "Thay băng, rửa vết thương & cắt chỉ",
      "PROCEDURE",
      120000,
      70000
    ),
    new ServiceDef(
      "IV-DRIP",
      "Truyền dịch tĩnh mạch theo y lệnh",
      "PROCEDURE",
      150000,
      80000
    ),
    new ServiceDef(
      "NEBULIZER",
      "Khí dung đường hô hấp",
      "PROCEDURE",
      80000,
      45000
    )
  );

  public static final List<StockDef> STOCK_ITEMS = List.of(
    // Thuốc (DRUG)
    new StockDef(
      "DEMO-A",
      "Thuốc mô phỏng A (Paracetamol cơ bản)",
      "DRUG",
      "viên",
      1000,
      200,
      200,
      "DEMO-2026",
      "2028-12-31"
    ),
    new StockDef(
      "PARA-500",
      "Paracetamol 500mg (Hạ sốt, giảm đau)",
      "DRUG",
      "viên",
      2000,
      500,
      150,
      "LT-2026-01",
      "2028-06-30"
    ),
    new StockDef(
      "AMOX-500",
      "Amoxicillin 500mg (Kháng sinh mô phỏng)",
      "DRUG",
      "viên",
      1500,
      350,
      100,
      "LT-2026-02",
      "2028-05-31"
    ),
    new StockDef(
      "OMEP-20",
      "Omeprazole 20mg (Giảm tiết acid dạ dày)",
      "DRUG",
      "viên",
      1200,
      300,
      80,
      "LT-2026-03",
      "2028-09-30"
    ),
    new StockDef(
      "CETI-10",
      "Cetirizine 10mg (Kháng dị ứng)",
      "DRUG",
      "viên",
      1000,
      250,
      60,
      "LT-2026-04",
      "2028-08-31"
    ),
    new StockDef(
      "ORESOL",
      "Oresol 245 (Gói bù nước & điện giải)",
      "DRUG",
      "gói",
      800,
      200,
      100,
      "LT-2026-05",
      "2028-10-31"
    ),
    new StockDef(
      "VITC-500",
      "Vitamin C 500mg (Tăng đề kháng)",
      "DRUG",
      "viên",
      1500,
      400,
      100,
      "LT-2026-06",
      "2028-12-31"
    ),
    new StockDef(
      "NACL-09",
      "Dung dịch NaCl 0.9% 500ml (Dịch truyền)",
      "DRUG",
      "chai",
      500,
      120,
      80,
      "LT-2026-07",
      "2028-04-30"
    ),
    // Vật tư y tế (SUPPLY)
    new StockDef(
      "SYR-5ML",
      "Bơm tiêm vô trùng 5ml (Vật tư)",
      "SUPPLY",
      "cái",
      3000,
      600,
      300,
      "VT-2026-01",
      "2029-12-31"
    ),
    new StockDef(
      "GAUZE-ST",
      "Gạc y tế vô trùng 10x10cm (Vật tư)",
      "SUPPLY",
      "gói",
      2000,
      400,
      250,
      "VT-2026-02",
      "2029-06-30"
    ),
    new StockDef(
      "GLOVE-M",
      "Găng tay y tế không bột size M (Vật tư)",
      "SUPPLY",
      "đôi",
      2500,
      500,
      300,
      "VT-2026-03",
      "2029-03-31"
    ),
    new StockDef(
      "IV-SET",
      "Bộ dây truyền dịch vô trùng (Vật tư)",
      "SUPPLY",
      "bộ",
      1000,
      200,
      120,
      "VT-2026-04",
      "2029-08-31"
    ),
    new StockDef(
      "BANDAGE",
      "Băng cuộn y tế co giãn 10cm (Vật tư)",
      "SUPPLY",
      "cuộn",
      1000,
      200,
      150,
      "VT-2026-05",
      "2029-12-31"
    )
  );

  public static Optional<ServiceDef> service(String code) {
    if (code == null) return Optional.empty();
    return SERVICES.stream()
      .filter(s -> s.code().equals(code))
      .findFirst();
  }

  public static Optional<StockDef> stock(String code) {
    if (code == null) return Optional.empty();
    return STOCK_ITEMS.stream()
      .filter(s -> s.code().equals(code))
      .findFirst();
  }
}
