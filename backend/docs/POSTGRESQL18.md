# PostgreSQL 18 tại máy phát triển

pgAdmin 4 là công cụ quản lý; dữ liệu được lưu trong dịch vụ PostgreSQL 18 chạy trực tiếp trên Windows.

- Máy chủ: `localhost`, cổng `5433`.
- Database ứng dụng: `his_demo`.
- Tài khoản ứng dụng: `his_demo_app`, không có quyền superuser, tạo database hoặc tạo role.
- Mật khẩu ứng dụng lấy từ `DB_PASSWORD` trong `backend/.env`, không dùng mật khẩu quản trị PostgreSQL.
- Bản sao lưu trước khi chuyển: `backend/backups/his-before-pg18.backup` (không đưa vào Git).

## Nhập dữ liệu

Sau khi tạo role và database trong kết nối quản trị đã được người dùng xác thực, chạy `./scripts/restore-native-pg18.ps1` tại backend. Script chỉ nhập vào database chưa có bảng, chạy toàn bộ việc phục hồi trong một giao dịch và giữ nguyên mã hồ sơ, dữ liệu cùng bộ đếm mã.

Script tạo `.env.postgres18` sau khi nhập thành công. `./run.ps1 -Database postgres -Sso` tự ưu tiên kết nối này. Mật khẩu vẫn đọc từ `.env`; hai file đều bị loại khỏi Git. `./run.ps1 -Database postgres -PostgresTarget docker -Sso` chọn lại PostgreSQL trong Docker tại cổng `15432` khi cần.

Docker vẫn cung cấp Redis, RabbitMQ và Keycloak. Không xóa volume PostgreSQL Docker hoặc bản sao lưu sau khi chuyển. Dữ liệu phát sinh ở hai database không tự đồng bộ; chỉ chạy một backend với database đã chọn.

## Xem trong pgAdmin

Mở `Servers > PostgreSQL 18 > Databases`, chọn Refresh nếu chưa thấy `his_demo`. Các bảng nằm tại `his_demo > Schemas > public > Tables`. Tên bảng nghiệp vụ bắt đầu bằng `his_`, thêm `portal_account` và `medication_administration`.

## Trạng thái chuyển dữ liệu ngày 04/11/2026

Đã phục hồi thành công vào PostgreSQL 18.6, kiểm tra nội dung toàn bộ 14 bảng và trạng thái 13 sequence đều khớp nguồn trước khi chạy lại ứng dụng. Tại thời điểm chuyển có 27 hồ sơ người bệnh, 26 đợt khám, 6 lịch hẹn. Báo cáo đối chiếu nằm tại `backend/backups/pg18-migration-verification.json`.

Backend đã chuyển sang `jdbc:postgresql://localhost:5433/his_demo` bằng tài khoản `his_demo_app`. Dữ liệu thử nghiệm tạo sau thời điểm chuyển chỉ ghi vào database mới. Không đồng bộ ngược về bản PostgreSQL Docker.

Sau khi chuyển, 7 bài Playwright đều đạt (quầy tiếp đón, hai vai trò nhân viên, cổng người bệnh, điều hướng sáu ô, luồng khám/thu phí/kết quả và chặn thu phí sai vai trò). Hai hồ sơ và hai đợt khám thử mới ghi thành công vào PostgreSQL 18; bản Docker giữ nguyên.
