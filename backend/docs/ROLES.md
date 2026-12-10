# Phân quyền HIS cho ĐATN — 8 vai trò

| Vai trò / tài khoản | Công việc | Chức năng gộp |
|---|---|---|
| Người bệnh — patient | Lịch hẹn, hồ sơ, kết quả, đơn và chi phí của mình | Cổng client |
| Tiếp đón — reception | Tiếp nhận, thẻ, lịch hẹn, phân phòng; lập/lưu trữ BA | KHTH/hồ sơ |
| Bác sĩ — doctor | Khám, chỉ định, kết luận; đi buồng, y lệnh, tổng kết ra viện | Ngoại trú + cấp cứu + nội trú |
| Điều dưỡng — nurse | Nhận bệnh, giường, chăm sóc, dùng thuốc và nhận hỗ trợ | Dinh dưỡng/suất ăn mô phỏng |
| Kỹ thuật viên — technician | XN, CĐHA, kết quả và xử lý phiếu máu | Ngân hàng máu mô phỏng |
| Thu ngân — cashier | Thu, tạm ứng, miễn giảm/tài trợ, hoàn, quyết toán/đối chiếu | Quầy ngoại trú + nội trú |
| Dược — pharmacist | Cấp đơn, duyệt lĩnh, kho và nhận trả thuốc | Kho + nhà thuốc |
| Quản trị — admin | Toàn quyền demo, vai trò, danh mục, báo cáo/tích hợp | Quản lý/giám sát |

Mật khẩu demo Demo@123. patient2 là tài khoản kiểm thử cách ly hồ sơ, cùng role PATIENT, không phải role thứ 9.

Mỗi vai trò có một không gian tại /client, /reception, /doctor, /nurse, /technician, /cashier, /pharmacist, /admin. Dùng lại màn hồ sơ thay vì tạo ứng dụng riêng cho từng công đoạn. Đường dẫn cũ records/dietitian/bloodbank/doctor_inpatient được ánh xạ sang nhóm mới ở frontend. Local không còn tài khoản cũ; script backend/scripts/sync-eight-roles.mjs vô hiệu hóa tài khoản demo đã gộp và gỡ role cũ trong Keycloak, giữ dữ liệu nghiệp vụ và audit.

## Các bước bàn giao còn được kiểm soát

Tiếp đón lập BA và lưu trữ BA đã kết thúc; bác sĩ quyết định kết thúc đợt; điều dưỡng nhận bệnh/xếp giường. Thu ngân thu/hoàn tiền, dược duyệt/cấp thuốc, kỹ thuật viên kiểm tra/cấp máu mô phỏng; điều dưỡng nhận và ghi dùng. Chặn dùng + đề nghị trả thuốc vượt lượng đã cấp.

Dinh dưỡng gộp điều dưỡng nên tạo/duyệt/cấp suất ăn có thể cùng nhóm thực hiện. Đây là cách thu gọn cho ĐATN; chưa phải phân tách trách nhiệm đầy đủ để vận hành bệnh viện. Chưa giới hạn nhân viên theo khoa/phòng, bác sĩ điều trị hoặc ca thu ngân. Người bệnh bị giới hạn dữ liệu theo tài khoản liên kết tại backend.

BHYT, thuốc, máu và suất ăn vẫn là mô phỏng đào tạo. Chưa có giám định BHYT chính thức, quản lý túi máu hoặc an toàn truyền máu thực tế.
