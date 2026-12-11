package vn.his.reporting;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import java.io.*;
import java.nio.file.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

  private final Workflow w;

  public ReportController(Workflow w) {
    this.w = w;
  }

  @GetMapping(value = "/receipts/{id}.pdf", produces = "application/pdf")
  public ResponseEntity<byte[]> pdf(@PathVariable Long id) throws Exception {
    w.access().require("CASHIER", "RECEPTION");
    var r = w.store().receipts.findById(id).orElseThrow();
    var e = w.store().encounters.findById(r.encounterId).orElseThrow();
    String path = System.getenv("PDF_FONT");
    if (path == null) path = Files.exists(Path.of("C:/Windows/Fonts/arial.ttf"))
      ? "C:/Windows/Fonts/arial.ttf"
      : "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
    var font = new Font(
      BaseFont.createFont(path, BaseFont.IDENTITY_H, BaseFont.EMBEDDED),
      11
    );
    var out = new ByteArrayOutputStream();
    var doc = new Document();
    PdfWriter.getInstance(doc, out);
    doc.open();
    doc.add(new Paragraph("BỆNH VIỆN THỰC HÀNH — CHỨNG TỪ MÔ PHỎNG", font));
    doc.add(new Paragraph("PHIẾU THU / CHI #" + id, font));
    doc.add(
      new Paragraph("Người bệnh: " + e.patientName + " | Đợt: " + e.id, font)
    );
    doc.add(new Paragraph("Ngày: " + r.createdAt + " | Loại: " + r.type, font));
    doc.add(
      new Paragraph(
        "Phương thức: " + java.util.Objects.toString(r.method, "Chưa ghi nhận"),
        font
      )
    );
    if (r.reason != null && !r.reason.isBlank()) doc.add(
      new Paragraph("Nội dung / mã giao dịch: " + r.reason, font)
    );
    for (var o : w.store().clinicalOrders.findAll())
      if (id.equals(o.receiptId)) doc.add(
        new Paragraph(
          o.name +
            " | Giá: " +
            o.price +
            " | BHYT demo: " +
            o.insuranceAmount +
            " | NB trả: " +
            o.patientPaid,
          font
        )
      );
    doc.add(
      new Paragraph(
        "Tổng chi phí: " + r.gross + " | BHYT demo: " + r.insurance,
        font
      )
    );
    doc.add(
      new Paragraph(
        "Miễn giảm: " +
          r.discount +
          " | Tài trợ: " +
          r.sponsor +
          " | Nguồn khác: " +
          r.otherSupport,
        font
      )
    );
    doc.add(
      new Paragraph(
        "Đối trừ tạm ứng: " + r.depositUsed + " | Hoàn dư: " + r.depositRefund,
        font
      )
    );
    doc.add(new Paragraph("Thu / chi thực tế: " + r.amount + " VNĐ", font));
    doc.add(
      new Paragraph("Không có giá trị hóa đơn hoặc thanh toán thực tế.", font)
    );
    doc.close();
    return ResponseEntity.ok()
      .header(
        HttpHeaders.CONTENT_DISPOSITION,
        "attachment; filename=receipt-" + id + ".pdf"
      )
      .body(out.toByteArray());
  }
}
