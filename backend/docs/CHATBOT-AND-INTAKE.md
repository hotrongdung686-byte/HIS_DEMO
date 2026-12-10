# Chatbot, giao diện và nhập liệu tiếp đón

## Gemini

Khóa đặt trong `backend/.env.ai` (không đưa vào Git), với `GEMINI_ENABLED=true`, `GEMINI_API_KEY` và `GEMINI_MODEL`. Khởi động lại backend sau khi đổi cấu hình. Không đặt khóa trong frontend hoặc `.env.ai.example`.

Mở **Trợ lý HIS → Hỏi Gemini**. Chatbot hỗ trợ hội thoại văn bản, hỏi tiếp có ngữ cảnh, giải thích kiến thức, soạn thảo và hướng dẫn sử dụng. Hiển thị Markdown, bảng, mã; có sao chép, mở rộng và tạo hội thoại mới. Gemini được chọn mặc định khi cấu hình sẵn sàng.

Các cặp hỏi–đáp thành công gần nhất (tối đa 12 cặp và 50.000 ký tự lịch sử) được gửi tới Google cùng câu hỏi mới. Lịch sử chỉ nằm trong bộ nhớ của phiên giao diện, xóa khi tải lại/đăng xuất; nút xóa chỉ xóa chế độ đang chọn. Câu lỗi không đưa vào ngữ cảnh. Không gửi nội dung của chế độ **Tra cứu HIS**, hồ sơ, kết quả xét nghiệm hay thông tin tài khoản sang Gemini tự động.

Đây là tích hợp Gemini API, không phải đăng nhập vào ứng dụng Gemini cá nhân. Chưa có tìm kiếm web, tải tệp, giọng nói, tạo ảnh hay đồng bộ lịch sử của ứng dụng Gemini. Trả lời AI không thay thế quyết định chuyên môn của bác sĩ. Không nhập thông tin định danh người bệnh vào chế độ Gemini.

Giao diện dùng `/api/assistant/guide/stream` và hiển thị từng phần ngay khi Google trả nội dung. Có nút dừng; câu trả lời bị dừng hoặc lỗi được loại khỏi ngữ cảnh gửi tiếp. Giới hạn chờ đầu phản hồi từ Google là 12 giây, đọc luồng tối đa 28 giây; phía giao diện giới hạn 20 giây trước nội dung đầu, 15 giây không có đoạn mới và 45 giây tổng cộng. Tối đa 3 yêu cầu đồng thời; thông báo riêng khi hết hạn mức, sai quyền khóa, model không tồn tại hoặc quá tải. Không ghi khóa hoặc nội dung hội thoại vào log ứng dụng. Chạy `node scripts/check-gemini.mjs` trong backend để thử kết nối bằng một câu hỏi không chứa dữ liệu bệnh nhân.

Tài liệu API: https://ai.google.dev/api/generate-content

## Sáng / tối

Nút trên thanh đầu trang có ở màn hình đăng nhập, cổng người bệnh và không gian nhân viên. Lựa chọn lưu tại trình duyệt và đồng bộ giữa các tab. Khi chưa chọn, theo chế độ của thiết bị. Ant Design, các bảng/form/khung chat và Grafana cùng đổi màu.

## Tiếp đón

Quầy tiếp đón dùng bố cục nghiệp vụ: tra cứu hồ sơ, lý do khám, đối tượng và chọn phòng ở trên; bảng điều phối gọi người bệnh theo ưu tiên rồi theo số tiếp nhận; ba khung thông tin cá nhân, BHYT và bổ sung; sinh hiệu ở dưới. Gọi số dùng hàng đợi khám đã đăng ký, không thay cho bước tạo lượt tiếp nhận.

Sinh hiệu là tùy chọn, lưu vào trường sinh hiệu của đợt khám cho cả đăng ký trực tiếp và tiếp nhận lịch hẹn. F4 lưu và cấp số; F6/F7/F8/F9 chuyển tới cá nhân/BHYT/bổ sung/sinh hiệu. Nút xóa nội dung nhập chỉ làm trống form, không xóa hồ sơ đã lưu. Thông tin bảo lãnh, chuyển tuyến, cùng chi trả và danh sách người thụ hưởng được lưu trong phiếu tiếp nhận; mở nút **Phiếu tiếp nhận** ở danh sách để đọc lại. Đây là dữ liệu nhập tại quầy, không phải xác minh tự động với công ty bảo hiểm hoặc BHXH. Quầy tiếp đón dùng chung menu, thanh điều hướng và bảng màu sáng/tối với các module HIS khác.

- Ngày và tháng nhập hai số, tự chuyển ô. Năm mặc định nhập hai số và hiện đủ bốn số ngay lập tức: 98 → 1998, 05 → 2005, 00 → 2000.
- Năm hai số thuộc khoảng 100 năm tính theo năm hiện tại. Trong năm 2026: 26 → 2026, 27 → 1927. Bật **4 số** để gõ đủ năm, đặc biệt người trên 100 tuổi. Có thể dán ngày đầy đủ. Ngày không tồn tại hoặc ở tương lai bị chặn.
- **Chỉ biết năm sinh** không tạo ngày/tháng giả; lưu năm và để trống ngày sinh.
- Ô thẻ BHYT luôn nhập được. Có nội dung thẻ thì tự chọn đối tượng BHYT. Nhập mã thẻ cũ 15 ký tự: đọc chữ số quyền lợi thứ ba, 1/2/5 → 100%, 3 → 95%, 4 → 80%.
- Mã số BHXH 10 số không chứa mức hưởng: cần chọn mã quyền lợi in riêng trên thẻ. Thay hoặc xóa mã thẻ sẽ xóa mức hưởng cũ nếu không xác định được từ mã mới.
- Đọc mã thẻ không xác nhận thẻ tồn tại, còn hạn hoặc quyền lợi hiện tại. Khi chưa có tài khoản kết nối BHXH, nút tra cứu mở hướng dẫn đối chiếu tại cổng chính thức; không hiển thị xác minh thành công giả.

Nguồn quy tắc thẻ: https://baohiemxahoi.gov.vn/tintuc/Pages/linh-vuc-bao-hiem-y-te.aspx?CateID=0&ItemID=12753&OtItem=date

Nguồn mẫu thẻ 10 số: https://baohiemxahoi.gov.vn/tintuc/Pages/cai-cach-thu-tuc-hanh-chinh.aspx?CateID=0&ItemID=15882
