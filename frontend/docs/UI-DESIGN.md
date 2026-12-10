# Thiết kế HIS One

Ngày đối chiếu tài liệu công khai: 05/11/2026. Thiết kế dành cho phạm vi đồ án 8 vai trò, sử dụng dữ liệu và nghiệp vụ hiện có của dự án.

## Tài liệu tham khảo và cách áp dụng

| Nguồn chính thức | Điểm tham khảo | Áp dụng trong dự án |
| --- | --- | --- |
| [FPT.eHospital 2.0+](https://fpt-is.com/ehospital-2-0/) | Lấy người bệnh làm trung tâm; tiếp nhận, hàng đợi, hồ sơ và kênh dành cho người bệnh | Màn hình bác sĩ có danh sách bên trái và hồ sơ đang chọn bên phải; cổng người bệnh có 6 tác vụ dễ nhận biết |
| [VNPT HIS](https://vnpt.vn/doanh-nghiep/san-pham-dich-vu/dich-vu-phan-mem-quan-ly-benh-vien-vnpt-his/) và [vnCare](https://vnpt.vn/doanh-nghiep/giai-phap-cntt/y-te-dien-tu) | Liên kết nghiệp vụ bệnh viện và các tác vụ đặt lịch, xem lịch sử của người bệnh | Giữ dữ liệu dùng chung giữa tiếp đón, khám, CLS, dược, viện phí; người bệnh truy cập hồ sơ riêng |
| [Oracle Health — Patient Panel](https://docs.oracle.com/en/industries/health/oracle-health-ehr/ehrfg/patient-panel.html) | Thông tin định danh và đợt khám nằm cố định trong bệnh án | Bệnh án mở trong khung rộng, hiển thị người bệnh, mã hồ sơ, đợt khám, phòng và dị ứng ở đầu |
| [Oracle Health — Schedule](https://docs.oracle.com/en/industries/health/oracle-health-ehr/ehrfg/schedule.html) | Lọc lịch theo trạng thái và hỗ trợ bàn phím | Lọc hàng đợi theo phòng, ưu tiên, trạng thái; tìm không dấu; phím lên/xuống chọn hồ sơ |
| [InterSystems TrakCare](https://www.intersystems.com/products/trakcare/) | Giao diện thống nhất, hồ sơ xuyên suốt và tìm kiếm để giảm thao tác | Dùng chung khung điều hướng, tìm chức năng/người bệnh bằng Ctrl+K và quay lại danh sách sau khi xử lý |

Đây là cách diễn giải để thiết kế dự án, không sao chép màn hình hay tài sản thương hiệu của các hãng. Chỉ tham khảo tài liệu công khai; không truy cập hệ thống khách hàng của nhà cung cấp.

## Hệ màu và nguyên tắc thao tác

- Xanh đêm `#0b1733` cho điều hướng và đăng nhập; xanh điện `#245cda` cho thao tác chính; cyan `#36d8ed` làm điểm nhấn.
- Biểu mẫu và bảng vẫn dùng nền sáng. Chữ chính 14 px, nhãn phụ rõ tương phản; nút/ô nhập cao 40 px.
- Màu cảnh báo giữ ý nghĩa riêng; trạng thái luôn có chữ, không chỉ dựa vào màu.
- Mỗi vai trò mở trực tiếp công việc chính: tiếp đón, khám bệnh, chăm sóc, CLS, thu ngân hoặc dược. Quản trị mở điều hành.
- Menu ghi đủ tên; trên màn hình nhỏ chuyển sang ngăn điều hướng. Hàng đợi và hồ sơ xếp dọc trên điện thoại.
- Cổng người bệnh ưu tiên đặt lịch, xem kết quả, đơn thuốc, chứng từ và hồ sơ. Trang chủ chỉ hiển thị tối đa 3 lịch hẹn sắp tới; lịch sử đầy đủ nằm trong mục riêng.

## Giới hạn nghiệp vụ được giữ rõ trên giao diện

Chưa có tài khoản/API BHXH được cấp. Nút tra cứu BHYT hướng dẫn mở cổng BHXH chính thức và luôn giữ trạng thái chưa xác minh; không biến kiểm tra định dạng hoặc thời hạn nhập tay thành kết quả xác thực. Tính BHYT, thuốc và các quy trình chuyên môn trong đồ án vẫn là dữ liệu thực hành. Không bổ sung chỉ báo AI, liên thông thiết bị hoặc xác thực thật khi chưa có kết nối tương ứng.

## Các tệp chính

- `src/ClinicalShell.tsx`: điều hướng, tìm nhanh, các màn hình đang mở.
- `src/ClinicalQueue.tsx`: hàng đợi và xem trước hồ sơ bác sĩ/thu ngân.
- `src/WorkOverview.tsx`: tổng quan công việc theo vai trò.
- `src/LoginPanel.tsx`, `src/PatientPortal.tsx`: đăng nhập và cổng người bệnh.
- `src/clinical.css`: bố cục và hệ màu dùng chung; `src/main.tsx`: token Ant Design.
- `e2e/clinical-workspace.spec.ts`: tìm người bệnh, mở bệnh án, giới hạn tab theo vai trò và điều hướng điện thoại.
