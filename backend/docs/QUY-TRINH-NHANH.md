# Thao tác nhanh trong HIS

## Tiếp đón
- Mặc định mở **Tiếp đón nhanh**. Tìm theo tên có/không dấu, mã NB, số điện thoại hoặc quét nội dung QR để dùng lại hồ sơ cũ.
- Nếu người bệnh đã có đợt đang mở, bấm **Mở đợt đang khám**, không đăng ký thêm một đợt.
- Nhập thông tin chính, lý do đến khám, đối tượng và phòng. Phần BHYT xuất hiện khi chọn đối tượng BHYT; mức hưởng theo mã vẫn chưa phải kết quả xác minh từ BHXH.
- Bấm **Lưu thông tin / F4**. Thông báo kèm số đợt và phòng khám hiện ngay trên trang; form sẵn sàng cho người tiếp theo, giữ quầy và phòng vừa chọn. **Xem / in phiếu** khi cần.
- Bật **Thông tin mở rộng** để nhập bảo lãnh, người liên hệ, sinh hiệu và các trường hành chính khác. Chuyển chế độ không xóa thông tin đã nhập. F6–F9 mở phần thông tin tương ứng; Alt+N nhập người mới.

## Bác sĩ
- Danh sách **Cần xử lý** hiển thị đợt chờ khám/đã gọi số, ưu tiên trước rồi theo số đợt. Chọn phòng để giới hạn hàng đợi. **Đang phục vụ** và **Tất cả** dùng để tìm lại hồ sơ.
- **Gọi & mở bệnh án** thực hiện gọi số rồi mở hồ sơ khi gọi thành công.
- Viết bệnh án trực tiếp trong hồ sơ. Sinh hiệu được lấy từ đợt tiếp đón; đổi tab chỉ định/kết quả vẫn giữ nội dung chưa lưu. Chọn hướng xử trí rồi bấm **Lưu bệnh án & kết luận**.
- Tại **Dịch vụ & kết quả**, tìm dịch vụ (có thể không dấu), chọn rồi bấm **Thêm chỉ định**. Nếu dịch vụ đã tồn tại, hệ thống yêu cầu đối chiếu trước khi thêm lần nữa.
- Đóng hồ sơ khi đang nhập sẽ nhắc về nội dung chưa lưu. Chuyển phòng/ra viện yêu cầu xử lý phần đang nhập trước. Không tự lưu kết luận, tự chọn chẩn đoán hay tự ra viện.

## Thu ngân
- Mở đầu ưu tiên đợt có dịch vụ chưa quyết toán. **Người còn khoản thu / F1** chuyển qua các đợt còn dịch vụ chưa thu, bỏ qua đợt đã đóng, dịch vụ đã hủy hoặc đã quyết toán.
- Giữ người bệnh đang chọn khi dữ liệu thay đổi; không tự chuyển người ngay sau thanh toán. Khi yêu cầu thanh toán đang xử lý, khóa chuyển người bệnh.
- Xác nhận tiền mặt, đối soát trực tuyến, hoàn tiền vẫn theo các bước kiểm tra hiện có. Phím F12 đưa tới thao tác thanh toán, không tự thu tiền.

## Theo dõi và kiểm tra
- Tiến độ trong hồ sơ cho biết kết luận, dịch vụ chờ kết quả, khoản chưa thu, thuốc chờ cấp theo quyền của từng vai trò. Đây là trạng thái hồ sơ, không phải khuyến nghị điều trị.
- Tìm kiếm không dấu được áp dụng cho tiếp đón và các bảng nghiệp vụ của điều dưỡng/kỹ thuật viên/dược.
- Kiểm thử mới: `frontend/e2e/fast-workflow.spec.ts` chặn toàn bộ API và dùng dữ liệu trong bộ nhớ; không tạo thêm hồ sơ mẫu trong PostgreSQL. Các E2E cũ có ghi dữ liệu chỉ dùng với môi trường kiểm thử riêng.
