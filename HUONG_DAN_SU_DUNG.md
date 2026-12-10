# HƯỚNG DẪN SỬ DỤNG HỆ THỐNG QUẢN LÝ BỆNH VIỆN — HIS ONE

> **Phạm vi sử dụng:** Đây là hệ thống phục vụ **đồ án tốt nghiệp và thử nghiệm quy trình nghiệp vụ bệnh viện (HIS)**. Các tích hợp bên ngoài như giám định BHYT (BHXH), cổng thanh toán ngân hàng/VNPay/MoMo, LIS/PACS và danh mục thuốc/vật tư đang hoạt động ở chế độ **mô phỏng / sandbox** — **không sử dụng cho vận hành lâm sàng thực tế**.

---

## 1. Tổng quan hệ thống

**HIS One** hỗ trợ trọn vẹn quy trình khám chữa bệnh **Ngoại trú**, **Nội trú**, **Cổng người bệnh**, **Biểu đồ điều hành** và **Trợ lý AI hướng dẫn thao tác** cho **8 vai trò**:

1. **Người bệnh (`patient`)** — Đặt lịch hẹn, xem lịch sử khám, kết quả CLS, đơn thuốc, viện phí.
2. **Tiếp đón (`reception`)** — Tạo hồ sơ hành chính, tiếp nhận ngoại trú, phân phòng, lập bệnh án nhập viện, lưu trữ hồ sơ.
3. **Bác sĩ (`doctor`)** — Khám ngoại trú, đi buồng nội trú, chỉ định cận lâm sàng, kê đơn thuốc/vật tư, kết luận & cho ra viện.
4. **Điều dưỡng (`nurse`)** — Nhận bệnh vào khoa & xếp giường, ghi diễn biến chăm sóc, thực hiện thuốc nội trú, quản lý suất ăn.
5. **Kỹ thuật viên (`technician`)** — Tiếp nhận/lấy mẫu xét nghiệm, thực hiện chẩn đoán hình ảnh & thủ thuật, trả kết quả CLS, phiếu máu mô phỏng.
6. **Thu ngân (`cashier`)** — Thu viện phí dịch vụ/BHYT mô phỏng, thu tạm ứng nội trú, duyệt hoàn tiền, đối chiếu thu chi & xuất phiếu thu PDF.
7. **Dược (`pharmacist`)** — Cấp phát đơn thuốc & vật tư y tế, quản lý tồn kho 3 kho (`Kho tổng`, `Nhà thuốc`, `Kho khoa`), duyệt lĩnh bù & nhận trả thuốc.
8. **Quản trị (`admin`)** — Giám sát toàn viện, chuyển nhanh không gian tất cả vai trò, xem báo cáo/biểu đồ, nhật ký kiểm toán (Audit), danh mục dịch vụ & thuốc, phân quyền.

### Danh mục tích hợp sẵn
- **19 dịch vụ kỹ thuật** (4 nhóm): Khám bệnh (`EXAM`), Xét nghiệm (`LAB`), Chẩn đoán hình ảnh (`IMAGING`), Thủ thuật (`PROCEDURE`).
- **13 danh mục Thuốc & Vật tư y tế**: 8 loại thuốc (`PARA-500`, `AMOX-500`, `OMEP-20`, `CETI-10`, `ORESOL`, `VITC-500`, `NACL-09`, `DEMO-A`) và 5 loại vật tư y tế (`SYR-5ML`, `GAUZE-ST`, `GLOVE-M`, `IV-SET`, `BANDAGE`) tự động đồng bộ tồn kho khi khởi động.

---

## 2. Tài khoản thực hành (Demo)

Mật khẩu mặc định cho môi trường đồ án: **`Demo@123`**  
*(Trên bản triển khai online/production, ô mật khẩu không tự điền sẵn để đảm bảo bảo mật — người dùng tự nhập `Demo@123`. Hãy đổi toàn bộ mật khẩu khi triển khai máy chủ thật.)*

| Vai trò | Tài khoản | Không gian mặc định | Quyền chính |
|---|---|---|---|
| Quản trị hệ thống | `admin` | `/admin` | Toàn bộ 16 chức năng + chuyển nhanh vai trò trên sidebar |
| Tiếp đón | `reception` | `/reception` | Tiếp nhận, lịch hẹn, lập BA nhập viện, lưu trữ BA |
| Bác sĩ | `doctor` | `/doctor` | Khám bệnh, chỉ định CLS, kê đơn, đi buồng, kết thúc đợt |
| Điều dưỡng | `nurse` | `/nurse` | Xếp giường, chăm sóc, thực hiện thuốc, suất ăn |
| Kỹ thuật viên | `technician` | `/technician` | Lấy mẫu, thực hiện CLS, trả kết quả, phiếu máu |
| Thu ngân | `cashier` | `/cashier` | Thu tiền, tạm ứng, hoàn tiền, đối chiếu, xuất PDF |
| Dược sĩ | `pharmacist` | `/pharmacist` | Cấp phát đơn, quản lý tồn kho, duyệt phiếu lĩnh, trả thuốc |
| Người bệnh | `patient` / `patient2` | `/client` | Đặt lịch khám, tra cứu kết quả, đơn thuốc, viện phí |

### Mẹo thao tác nhanh trên mọi màn hình
- **`Ctrl + K`** (hoặc **`Cmd + K`**): Mở ô tìm nhanh người bệnh, mã đợt khám hoặc chức năng ở thanh trên cùng.
- **Nút Sáng / Tối** (góc trên bên phải): Chuyển đổi chế độ giao diện Sáng / Tối, tự động lưu theo trình duyệt.
- **Dải luồng khám chữa bệnh 6 chặng** trên màn hình Tổng quan: Bấm trực tiếp vào từng chặng để mở đúng danh sách công việc đang chờ.

---

## 3. Quy trình nghiệp vụ xuyên suốt

### 3.1. Luồng Ngoại trú (7 bước)

```mermaid
flowchart LR
  A["1. Tiếp đón\nTạo hồ sơ & Phân phòng"] --> B["2. Phòng khám\nGọi số & Chỉ định CLS"]
  B --> C["3. Thu ngân\nThu phí dịch vụ / BHYT"]
  C --> D["4. Kỹ thuật viên\nLấy mẫu & Trả kết quả"]
  D --> E["5. Bác sĩ\nKết luận & Kê đơn"]
  E --> F["6. Dược\nCấp phát thuốc"]
  F --> G["7. Kết thúc lượt\nTrả thẻ BHYT & Đóng BA"]
```

1. **Tiếp đón (`/reception`)**: Chọn **Tiếp nhận & hàng đợi** → bấm **+ Hồ sơ NB** (nếu người bệnh mới) → bấm **Tiếp nhận**, chọn người bệnh, đối tượng (`Tự chi trả` hoặc `BHYT` + mức hưởng mô phỏng), phòng khám (`Nội tổng hợp`, `Ngoại tổng hợp`, `Nhi`).
2. **Bác sĩ gọi khám & chỉ định (`/doctor`)**: Vào **Khám & bệnh án** → bấm **Gọi số** → **Mở hồ sơ** → tab **Dịch vụ & kết quả** → bấm chip chỉ định nhanh (ví dụ `CBC`, `US`, `XR`, `ECG`) hoặc chọn từ 19 dịch vụ.
3. **Thu ngân thanh toán (`/cashier`)**: Vào **Thu ngân & BHYT** (hoặc tab **Viện phí / BHYT** trong hồ sơ) → chọn phương thức (`Tiền mặt`, `Chuyển khoản`, `VNPay`, `MoMo`) → bấm **Thu tiền** → có thể xem/tải **Phiếu thu PDF**.
4. **Kỹ thuật viên CLS (`/technician`)**: Vào **Cận lâm sàng** → bấm **Lấy mẫu** (với xét nghiệm) → bấm **Nhập kết quả** và lưu.
5. **Bác sĩ kết luận & kê đơn**: Mở lại hồ sơ → tab **Bệnh án & xử trí** → nhập chẩn đoán, sinh hiệu, hướng xử trí (`Điều trị ngoại trú`) → bấm **Lưu khám**. Chuyển sang tab **Đơn thuốc & vật tư** → chọn thuốc/vật tư, số lượng, cách dùng → lưu đơn.
6. **Dược cấp phát (`/pharmacist`)**: Vào **Dược & cấp phát** → bấm **Cấp thuốc** cho đơn đang chờ (tồn kho nhà thuốc tự động trừ).
7. **Kết thúc lượt khám**: Mở hồ sơ → bấm **Kết thúc lượt khám**. Hệ thống tự kiểm tra điều kiện (viện phí đã thanh toán, CLS đã trả kết quả, đơn thuốc đã cấp, thẻ BHYT đã trả nếu có giữ thẻ) trước khi đóng lượt (`CLOSED`).

---

### 3.2. Luồng Nội trú (7 bước)

```mermaid
flowchart LR
  A["1. Bác sĩ\nChỉ định nhập viện"] --> B["2. Thu ngân\nThu phí ngoại trú"]
  B --> C["3. Tiếp đón\nLập bệnh án nhập viện"]
  C --> D["4. Thu ngân\nThu tạm ứng nội trú"]
  D --> E["5. Điều dưỡng\nNhận bệnh & Xếp giường"]
  E --> F["6. Khoa nội trú\nY lệnh, Chăm sóc, Thuốc, CLS"]
  F --> G["7. Quyết toán & Ra viện\nLưu trữ bệnh án"]
```

1. **Chỉ định nhập viện**: Bác sĩ lưu khám với hướng xử trí **Nhập viện (`ADMIT`)**.
2. **Thanh toán phần ngoại trú**: Thu ngân thu hết các dịch vụ ngoại trú chưa thanh toán.
3. **Lập bệnh án nhập viện**: Tiếp đón mở hồ sơ (tab **Nội trú / Tiếp đón / hồ sơ**) → bấm **Lập bệnh án nhập viện**.
4. **Tạm ứng nhập viện**: Thu ngân vào **Quản lý tạm ứng** (hoặc tab **Viện phí / BHYT**) → thu khoản tạm ứng (ví dụ `2.000.000đ` – `5.000.000đ`).
5. **Nhận bệnh & xếp giường**: Điều dưỡng vào **Nội trú & giường** → chọn khoa và giường trống (`Nội A-01`, `Ngoại A-01`, `Nhi A-01`...) → bấm **Nhận bệnh / xếp giường**.
6. **Điều trị & chăm sóc tại khoa**:
   - Bác sĩ **Đi buồng & y lệnh**: chỉ định thêm CLS/thủ thuật nội trú, kê thuốc/vật tư, ghi diễn biến.
   - Điều dưỡng ghi **Chăm sóc người bệnh**, xác nhận **Thực hiện thuốc**, tạo phiếu hỗ trợ (suất ăn, lĩnh/trả máu, trả thuốc).
   - Có thể chuyển khoa/giường bất cứ lúc nào khi giường đích còn trống.
7. **Quyết toán, Ra viện & Lưu trữ**:
   - Thu ngân quyết toán chi phí nội trú (tự động cấn trừ tạm ứng; hoàn phần dư hoặc thu thêm phần thiếu).
   - Bác sĩ kết thúc đợt điều trị / tổng kết ra viện.
   - Tiếp đón bấm **Lưu trữ bệnh án** sau khi lượt đã đóng.

---

### 3.3. Cổng Người bệnh (`/client`)
Đăng nhập bằng `patient` / `Demo@123`:
- Xem **Hành trình khám 4 bước** trực quan ngay trang chủ.
- **Đặt lịch khám**: Chọn phòng khám, ngày giờ mong muốn và lý do khám → lịch hẹn tự đồng bộ về màn hình Tiếp đón.
- **Lịch hẹn / Kết quả CLS / Đơn thuốc / Viện phí / Hồ sơ**: Chỉ hiển thị dữ liệu thuộc chính tài khoản người bệnh đang đăng nhập (tách biệt hoàn toàn với người bệnh khác).

---

## 4. Biểu đồ vận hành & Trợ lý AI

### Biểu đồ điều hành (Admin & Thu ngân)
- **Khi chạy kèm Docker Grafana (Local / VPS)**: Tự động nhúng dashboard **Grafana** thời gian thực (Prometheus metrics từ backend).
- **Khi chạy online trên Cloud không có Grafana (Render + Vercel)**: Tự động chuyển sang chế độ **Biểu đồ trực tiếp HIS** với 4 biểu đồ thời gian thực từ PostgreSQL:
  1. Lượt khám theo phòng/khoa.
  2. Thực thu theo phương thức thanh toán.
  3. Biểu đồ vòng tròn tiến độ dịch vụ & cận lâm sàng.
  4. Cơ cấu BHYT vs Tự chi trả và Ngoại trú vs Nội trú.

### Trợ lý AI HIS (nút **Trợ lý HIS** ở góc dưới bên phải)
- Hỗ trợ hướng dẫn quy trình, giải thích chức năng và điều hướng nhanh sang màn hình cần làm.
- **Nguyên tắc an toàn**: Hệ thống tự động chặn gửi thông tin định danh cá nhân (CCCD, số điện thoại, số thẻ BHYT, mã hồ sơ nhạy cảm) lên Gemini. AI **không chẩn đoán bệnh, không kê đơn** và không thay thế nhân viên y tế.
- Yêu cầu biến môi trường `GEMINI_API_KEY` ở backend; nếu chưa cấu hình, trợ lý sẽ hiển thị thông báo rõ ràng mà không làm gián đoạn hệ thống.

---

## 5. Nạp & Dọn dữ liệu mẫu `[TEST]`

Để trình diễn nhanh đầy đủ **3 người bệnh ngoại trú + 3 người bệnh nội trú** chia đều dịch vụ, thuốc/vật tư, giường và doanh thu (gắn nhãn `[TEST]`, mã định danh `TEST-HIS-*`, không ảnh hưởng dữ liệu thật):

- **Nạp vào PostgreSQL cục bộ (`his_demo`)**:
  ```powershell
  & 'd:\HIS_DEMO\backend\scripts\run-local-sql.ps1' -SqlFile 'd:\HIS_DEMO\backend\scripts\seed-6-patients-test.sql'
  ```
- **Nạp vào Neon PostgreSQL (online)**: Mở **Neon Console → SQL Editor**, copy nội dung [backend/scripts/seed-6-patients-test.sql](file:///d:/HIS_DEMO/backend/scripts/seed-6-patients-test.sql) và bấm **Run**.
- **Dọn sạch riêng bộ dữ liệu `[TEST]`** (an toàn, giữ nguyên mọi dữ liệu khác):
  ```powershell
  & 'd:\HIS_DEMO\backend\scripts\run-local-sql.ps1' -SqlFile 'd:\HIS_DEMO\backend\scripts\cleanup-6-patients-test.sql'
  ```

---

## 6. Cài đặt & Khởi chạy hệ thống

### 6.1. Chạy Local trên máy phát triển (Windows)
**Yêu cầu:** Java 21, Node.js 20+, PostgreSQL 18 (tùy chọn — có thể chạy H2 cục bộ).

1. **Khởi động Backend** (cổng `8090`):
   ```powershell
   cd backend
   # Chạy nhanh với H2 cục bộ:
   .\run.ps1
   # Hoặc chạy với PostgreSQL 18 cục bộ:
   .\run.ps1 -Database postgres
   ```
2. **Khởi động Frontend** (cổng `5173`):
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
3. Mở trình duyệt tại `http://localhost:5173`.

### 6.2. Triển khai Online miễn phí (Neon + Render + Vercel)
- **Database**: Tạo project PostgreSQL (Singapore) trên **Neon.tech**.
- **Backend**: Tạo *Web Service* (Runtime: `Docker`, Root Directory: `backend`, Region: `Singapore`) trên **Render.com** với 4 biến môi trường: `SPRING_PROFILES_ACTIVE=postgres`, `DB_URL`, `DB_USER`, `DB_PASSWORD`.
- **Frontend**: Import repo vào **Vercel** (Root Directory: `frontend`), file `frontend/vercel.json` tự động proxy `/api/*` sang backend Render và hỗ trợ SPA routing.

### 6.3. Triển khai Máy chủ thử nghiệm VPS Linux (Docker Compose + Nginx + HTTPS)
Xem hướng dẫn chi tiết từng lệnh (tường lửa UFW, SSL Let's Encrypt, backup/restore tự động và GitHub Actions CI/CD) tại:
- [backend/docs/STAGING-DEPLOY.md](file:///d:/HIS_DEMO/backend/docs/STAGING-DEPLOY.md)
- [backend/compose.staging.yml](file:///d:/HIS_DEMO/backend/compose.staging.yml)
- [.github/workflows/ci-deploy.yml](file:///d:/HIS_DEMO/.github/workflows/ci-deploy.yml)

---

## 7. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân | Cách khắc phục |
|---|---|---|
| Đăng nhập báo *"Chưa kết nối được máy chủ backend"* | Backend chưa bật hoặc đang khởi động (trên Render Free mất ~45–60s để tỉnh sau 15 phút nghỉ) | Kiểm tra backend đã chạy; trên bản online chờ 30–60 giây rồi bấm đăng nhập lại. |
| Biểu đồ điều hành báo *"Chưa có dữ liệu"* | Database mới tạo chưa có lượt khám/hóa đơn trong khoảng thời gian đang chọn | Đổi bộ lọc sang **Toàn bộ**, tiếp nhận thử 1 người bệnh hoặc nạp `seed-6-patients-test.sql`. |
| Không kết thúc được lượt khám | Còn chỉ định chưa trả kết quả, đơn thuốc chưa cấp, viện phí chưa thu hoặc chưa trả thẻ BHYT | Xem hộp thoại **Điều kiện kết thúc lượt khám** và bấm **Mở mục** để xử lý nốt bước còn thiếu. |
| Trợ lý AI báo chưa cấu hình | Chưa đặt biến `GEMINI_API_KEY` ở backend | Bổ sung `GEMINI_API_KEY` trong `.env.ai` (local) hoặc Environment Variables (Render/VPS) rồi khởi động lại backend. |
