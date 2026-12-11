# Tổng hợp cải tiến kiến trúc & giao diện HIS One

Tài liệu này ghi nhận các cải tiến kiến trúc backend, bảo mật, DevOps và hệ thống giao diện mới (**Clinical Glass**) đã được triển khai trên nhánh hiện tại.

---

## 1. Các thay đổi đã thực hiện

### Backend & Bảo mật
1. **Loại bỏ mật khẩu demo viết cứng ngoài môi trường `local`** ([SecurityConfig.java](file:///d:/HIS_DEMO/backend/src/main/java/vn/his/shared/SecurityConfig.java)):
   - Mật khẩu cho các tài khoản in-memory được đọc từ `his.demo.password` (`${HIS_DEMO_PASSWORD:}`).
   - Riêng profile `local` và `test` giữ mặc định `Demo@123` để tiện phát triển và chạy test.
   - Ở mọi môi trường không dùng `local`/`keycloak` (ví dụ `postgres` trên Render), nếu không đặt `HIS_DEMO_PASSWORD`, ứng dụng sẽ từ chối khởi động (`IllegalStateException`).
2. **Bổ sung kiểm tra phân quyền endpoint & bộ test kiểm chứng**:
   - Bổ sung `access.require("CASHIER")` trực tiếp tại `OnlinePaymentController.list`, `.get`, `.refresh`.
   - Rà soát toàn bộ endpoint ghi (`POST`/`PUT`/`DELETE`) trên toàn bộ controller — tất cả đều có kiểm tra quyền theo vai trò.
   - Thêm [EndpointAuthorizationTest.java](file:///d:/HIS_DEMO/backend/src/test/java/vn/his/EndpointAuthorizationTest.java) kiểm chứng 401/403 theo từng vai trò.
3. **Thu hẹp `/api/state` theo vai trò và cửa sổ dữ liệu** ([WorkspaceStateService.java](file:///d:/HIS_DEMO/backend/src/main/java/vn/his/shared/WorkspaceStateService.java)):
   - Giữ nguyên cấu trúc 11 khóa JSON để tương thích frontend, nhưng giới hạn phạm vi dữ liệu theo nguyên tắc *least privilege* và cửa sổ hoạt động.
   - Giảm tần suất polling frontend xuống 60 giây và bổ sung debounce 300ms cho sự kiện SSE.
   - Màn hình Tiếp đón bổ sung tìm kiếm từ xa `/api/patients/page?q=...&size=20` (debounce 300ms) gộp với danh sách cục bộ để vẫn tra cứu được bệnh nhân cũ ngoài top 200.
4. **Chuyển quản lý schema sang Flyway + `ddl-auto: validate`**:
   - Thêm `flyway-core` và `flyway-database-postgresql` vào `pom.xml`.
   - Xóa bộ migration tự viết `SchemaMigration.java` và `SchemaMigrationTest.java`.
   - Cấu hình `spring.flyway.baseline-on-migrate=true`, `baseline-version=0` và `spring.jpa.hibernate.ddl-auto=validate` mặc định.
   - Thêm [FlywaySchemaTest.java](file:///d:/HIS_DEMO/backend/src/test/java/vn/his/FlywaySchemaTest.java) kiểm chứng Flyway V1/V2 khớp hoàn toàn với các JPA entity.
5. **Thay thế quét toàn bảng (`findAll().stream()`) bằng Spring Data derived queries**:
   - Loại bỏ toàn bộ `findAll().stream()` trong `Workflow`, `PortalController`, `CareController`, `NursingController`, `InpatientController`, `ReceptionController`, `ClinicalPdfController`, `PatientSearchController`, `AssistantController`.
6. **Tách `Workflow` (493 dòng) thành các domain service theo module**:
   - `EncounterSupport` (`shared`), `ReceptionService` (`reception`), `BillingService` (`billing`), `ClinicalOrderService` (`clinical`), `EncounterLifecycleService` (`clinical`), `PharmacyService` (`pharmacy`).
   - `Workflow` giữ vai trò facade mỏng (`@Deprecated`) để đảm bảo tương thích ngược với các test hiện có; các controller và `PaymentTransactions` đã inject trực tiếp domain service mới.
7. **Chuẩn hóa định dạng Java & DevOps**:
   - Thêm script `format:java` và `format:java:check` (Prettier + `prettier-plugin-java`), format toàn bộ mã nguồn Java và đưa vào CI.
   - `backend/Dockerfile`: chạy non-root (`USER his`, UID 10001), thêm `HEALTHCHECK` cổng `9091`.
   - `compose.yml`: thêm `healthcheck` cho `backend`, `frontend` chờ `backend: service_healthy`.
   - `.github/workflows/ci-deploy.yml`: thêm bước kiểm tra định dạng Java và job `docker-build`.
   - Thêm `.github/dependabot.yml` tự động cập nhật Maven, npm và GitHub Actions hằng tuần.

### Frontend — Giao diện mới "Clinical Glass"
- **Hệ thống thiết kế mới** (`frontend/src/styles/`): pha trộn **Clinical Modern** (bảng dữ liệu sắc nét, mật độ cao, nền surface đặc cho biểu mẫu/bảng) và **Glassmorphism/Gradient** (sidebar nổi kính mờ, topbar sticky kính mờ, thẻ KPI kính mờ, gradient teal → blue → violet cho thương hiệu và hành động chính).
- Tích hợp font `@fontsource-variable/inter` (hỗ trợ đầy đủ tiếng Việt) với `tabular-nums`.
- Hỗ trợ đầy đủ **Light mode** và **Dark mode**, thu gọn sidebar (lưu `his-nav-collapsed`), màn hình đăng nhập chia đôi với hero mesh gradient.
- Xóa 11 file CSS cũ chồng chéo; gói CSS sau build gọn còn ~53 kB (~10 kB gzip).
- Tách `CommandDialog.tsx`, `PatientRecordDrawer.tsx` và `app/types.tsx` khỏi `App.tsx` (giảm hơn 700 dòng).

---

## 2. Biến môi trường cần cấu hình khi triển khai (Render / VPS)

Khi triển khai lên Render hoặc VPS (không dùng profile `local`), **bắt buộc** cấu hình:

| Biến môi trường | Giá trị khuyến nghị | Ghi chú |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `postgres` (hoặc `postgres,keycloak,staging`) | Tuyệt đối không để mặc định `local` trên internet |
| `DB_URL` | `jdbc:postgresql://<host>:<port>/<db>` | Kết nối PostgreSQL |
| `DB_USER` | `<user>` | Tài khoản DB |
| `DB_PASSWORD` | `<secret>` | Mật khẩu DB |
| `HIS_DEMO_PASSWORD` | `<strong-password>` | Bắt buộc nếu không dùng profile `keycloak` |

---

## 3. Flyway Baseline cho cơ sở dữ liệu cũ

- Với database PostgreSQL đã tồn tại sẵn dữ liệu từ trước (chưa có bảng `flyway_schema_history`): Flyway được cấu hình `baseline-on-migrate: true` với `baseline-version: 0`, nên sẽ tự tạo bảng lịch sử ở bản `0` rồi chạy `V1__baseline_schema.sql` và `V2__indexes.sql` (cả hai đều dùng `IF NOT EXISTS`, an toàn tuyệt đối với dữ liệu đang có).
- Khi thêm thay đổi schema trong tương lai, tạo file mới `V3__...sql`, không sửa `V1`/`V2`.

---

## 4. Ma trận dữ liệu `/api/state` theo vai trò

| Tập dữ liệu | Phạm vi trả về | Vai trò được nhận |
|---|---|---|
| `encounters` | Đợt đang mở + tối đa 50 đợt đã đóng gần nhất (tập `E`) | Mọi nhân viên |
| `orders`, `prescriptions` | Thuộc tập `E` | Mọi nhân viên |
| `receipts`, `refunds` | Thuộc tập `E` | `ADMIN`, `CASHIER`, `RECEPTION`, `DOCTOR`, `TECHNICIAN` (vai trò khác nhận `[]`) |
| `patients` | Bệnh nhân thuộc `E` ∪ lịch hẹn `BOOKED`; riêng `RECEPTION`/`ADMIN` cộng thêm top 200 mới nhất | Mọi nhân viên |
| `appointments` | Lịch `BOOKED` ∪ 50 lịch gần nhất | Mọi nhân viên |
| `stock` | Toàn bộ danh mục tồn kho | Mọi nhân viên |
| `transfers` | Phiếu lĩnh / chuyển kho | `ADMIN`, `PHARMACIST`, `NURSE` (vai trò khác nhận `[]`) |
| `audit` | `ADMIN`: 100 bản ghi mới nhất; vai trò khác: tối đa 50 bản ghi thuộc `E` | Mọi nhân viên |
| `events` | 100 sự kiện outbox mới nhất | Chỉ `ADMIN` (vai trò khác nhận `[]`) |

---

## 5. Hạng mục cố ý để lại cho giai đoạn sau

- Chuyển các cột ngày từ `String` sang `LocalDate`/`Instant` và trạng thái sang `enum` (cần migration chuyển đổi dữ liệu hiện có và đồng bộ frontend).
- Đưa danh mục dịch vụ, giá viện phí và mức hưởng BHYT vào bảng CSDL có ngày hiệu lực.
- Ghi nhật ký kiểm toán cho cả thao tác **đọc** hồ sơ bệnh nhân.
- Chuyển bộ đếm rate-limit và phiên Grafana từ bộ nhớ RAM sang Redis khi chạy nhiều instance.
- Xuất XML giám định BHYT theo chuẩn 4210/130 và tích hợp HL7 FHIR.
- Nâng cấp image PostgreSQL trong `compose.yml` từ 16 lên 18 và đổi `frontend/Dockerfile` sang `nginx-unprivileged` (cần đổi cổng 80 trong `nginx.conf`).
