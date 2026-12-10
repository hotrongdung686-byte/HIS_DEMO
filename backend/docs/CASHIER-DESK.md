# Màn hình thu ngân

Vào `/cashier` hoặc mục **Thu ngân & BHYT** của quản trị. Chọn hồ sơ bằng tên, mã người bệnh hoặc mã hồ sơ trên thanh tìm kiếm.

- Bốn khung trên hiển thị người bệnh, thông tin đợt khám, số tiền và các chứng từ đã lập.
- Bảng dịch vụ nhóm theo nghiệp vụ, lọc chưa thu/đã thu/tất cả và tìm tên dịch vụ. Khung thanh toán luôn tính toàn bộ dịch vụ chưa thu, không phụ thuộc bộ lọc.
- Khung bên phải cho nhập miễn giảm, tài trợ, nguồn khác, tiền khách đưa và chọn tiền mặt/MoMo/VNPay. Thu thêm dự kiến cập nhật theo đối trừ tạm ứng và các khoản giảm.
- Tiền mặt yêu cầu xác nhận đã đối chiếu trước khi lập phiếu. MoMo/VNPay hiện dùng môi trường thử nghiệm; chỉ lập phiếu sau khi backend xác minh kết quả, không lấy việc mở liên kết làm căn cứ đã trả tiền.
- Các tab tạm ứng, hoàn tiền, chứng từ dùng dữ liệu thật trong database. Hoàn tạm ứng yêu cầu lý do; chứng từ hoàn có số tiền âm.
- Danh sách phiếu thu tìm theo số phiếu, tên người bệnh, mã hồ sơ; nút xem/in dùng chứng từ và PDF hiện có.
- F1 chọn lượt đang mở tiếp theo; F2 mở danh sách phiếu; F12 đưa con trỏ đến nút thanh toán, không tự thu tiền.
- Giao diện hỗ trợ sáng/tối và chuyển thành một cột trên màn hình nhỏ.

BHYT hiển thị mức hưởng và chi phí mô phỏng đã ghi nhận, chưa xác minh với BHXH. Chưa bổ sung chia phiếu, hóa đơn điện tử hoặc bảo lãnh ngoài các khoản hỗ trợ hiện có.

Kiểm tra giao diện: `npx playwright test e2e/cashier-desk.spec.ts e2e/analytics-assistant-payment.spec.ts -g Cashier`. Các ca kiểm tra tạo hồ sơ có tiền tố TEST và giao dịch thử nghiệm.
