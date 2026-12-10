package vn.his.reporting;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import vn.his.shared.*;

@RestController
@RequestMapping("/api/reports")
public class ClinicalPdfController {

  private final Workflow w;

  public ClinicalPdfController(Workflow w) {
    this.w = w;
  }

  @GetMapping(value = "/encounters/{id}.pdf", produces = "application/pdf")
  public byte[] encounter(@PathVariable Long id) throws Exception {
    w.access().require("DOCTOR", "NURSE", "RECEPTION");
    var e = w.store().encounters.findById(id).orElseThrow();
    var lines = new ArrayList<String>();
    lines.add("PHIẾU KHÁM / TÓM TẮT BỆNH ÁN MÔ PHỎNG");
    lines.add("NB: " + e.patientName + " | Đợt #" + e.id);
    lines.add("Phòng: " + e.room + " | Khoa: " + e.department);
    lines.add("Chẩn đoán: " + e.diagnosis);
    lines.add("Sinh hiệu: " + e.vitals);
    lines.add("Nội dung khám: " + e.clinicalNote);
    lines.add("Hướng xử trí: " + e.disposition + " | Hẹn khám: " + e.followup);
    lines.add("Kết quả điều trị: " + e.outcome);
    for (var o : w.store().clinicalOrders.findAll())
      if (o.encounterId.equals(id)) lines.add(
        o.name + " | " + o.status + " | " + o.resultText
      );
    return render(lines);
  }

  @GetMapping(value = "/prescriptions/{id}.pdf", produces = "application/pdf")
  public byte[] rx(@PathVariable Long id) throws Exception {
    w.access().require("DOCTOR", "PHARMACIST", "RECEPTION");
    var r = w.store().prescriptions.findById(id).orElseThrow();
    var e = w.store().encounters.findById(r.encounterId).orElseThrow();
    return render(
      java.util.List.of(
        "ĐƠN THUỐC MÔ PHỎNG #" + id,
        "NB: " + e.patientName,
        "Thuốc: " + r.name,
        "Số lượng: " + r.quantity,
        "Ghi chú: " + r.instruction,
        "Không sử dụng cho điều trị thực tế"
      )
    );
  }

  private byte[] render(java.util.List<String> lines) throws Exception {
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
    doc.add(new Paragraph("HIS DEMO — DỮ LIỆU THỰC HÀNH", font));
    for (var line : lines) doc.add(new Paragraph(line, font));
    doc.close();
    return out.toByteArray();
  }
}
