# Đối chiếu các sơ đồ nghiệp vụ

Ảnh gốc được giữ tại reference/ để tiếp tục đối chiếu khi phát triển.

| Sơ đồ | Nhóm thao tác | Màn hình / API |
|---|---|---|
| Ngoại trú BHYT + tự túc | Lấy số, ưu tiên, đặt lịch, tiếp đón | Tiếp nhận & hàng đợi; Lịch hẹn; /patients, /encounters, /appointments |
| Ngoại trú | Phân phòng, gọi số, chuyển phòng | /encounters/{id}/call; /room |
| Ngoại trú | Khám, kết luận và 6 hướng xử trí | Bệnh án & xử trí; /exam |
| Ngoại trú | Giá chênh lệch, tự túc và hỗ trợ BHYT demo | Thu ngân & BHYT; /payments |
| Ngoại trú | Chỉ định DVKT, XN, CĐHA/thủ thuật | Dịch vụ & kết quả; /orders |
| Ngoại trú | Lấy mẫu, thực hiện, trả kết quả | Cận lâm sàng; /orders/{id}/advance |
| Ngoại trú | Trả thẻ, lấy thuốc, hẹn khám | /card-return, /prescriptions, /dispense; trường followup |
| Nội trú (3 → 4-1 → 5-1 → 6) | Quyết toán ngoại trú, KHTH lập BA, tạm ứng, nhận bệnh | /payments → /admission-file → /deposits → /admit |
| Nội trú (6-2) | Chuyển khoa/giường | /ward-transfer |
| Nội trú (7, 8-1) | Y lệnh/CLS, chăm sóc, diễn biến | /orders, /prescriptions, /progress |
| Nội trú (12, 8-2) | Lĩnh/chuyển kho, duyệt/phát, trả thuốc | Kho & lĩnh bù; /transfers; Dược & cấp phát; CareTask DRUG_RETURN |
| Nội trú (13) | Lĩnh/trả máu | Máu, dinh dưỡng & trả thuốc; CareTask BLOOD/BLOOD_RETURN |
| Nội trú (14, 8-3) | Tổng hợp/duyệt/cấp/nhận suất ăn | CareTask MEAL |
| Nội trú (7.1–7.4, 5-2, 4-2) | Kết luận, thanh toán, hoàn dư, kết thúc, lưu trữ | Bệnh án / viện phí; /close → /archive; PDF tóm tắt BA |

## Quy tắc chuyển trạng thái

- Đợt khám: WAITING → CALLED → EXAMINED, hoặc ADMISSION_ORDERED → ADMISSION_READY → INPATIENT → CLOSED.
- Chỉ định XN: ORDERED → SAMPLED → PROCESSING → COMPLETED. CĐHA/thủ thuật: ORDERED → PROCESSING → COMPLETED.
- Phiếu chuyển kho: PENDING → IN_TRANSIT → RECEIVED.
- Yêu cầu hoàn: PENDING → APPROVED; tạo phiếu SERVICE_REFUND, không sửa phiếu PAYMENT gốc.
- Suất ăn/lĩnh máu: REQUESTED → APPROVED → ISSUED → COMPLETED; trả máu/trả thuốc: REQUESTED → COMPLETED sau duyệt.
- NO_SHOW không tự đánh dấu dịch vụ khám là đã thực hiện. Hủy chỉ định chưa thu hoặc hoàn dịch vụ đã thu theo quy trình trước kết thúc đợt.

## Những nhánh mới được mô phỏng một phần

Cấp giấy nghỉ hưởng BHXH/xin dấu, bàn giao vật lý thẻ/VTTY, đánh giá dinh dưỡng theo mẫu chuyên khoa, quy trình an toàn truyền máu, lĩnh bù tự động theo mức tồn, trả vật tư theo lô, thủ thuật/phẫu thuật và tư vấn BA 15 ngày chưa đầy đủ. Không phát hành giấy tờ pháp lý, XML quyết toán hay y lệnh điều trị thật.

BHYT là chính sách mô phỏng riêng ở module insurance, không sao chép quy định thực tế từ các ghi chú đào tạo chưa xác nhận.
