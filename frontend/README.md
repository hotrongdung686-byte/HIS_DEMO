# HIS frontend

React 18 + TypeScript + Vite, Ant Design 5, TanStack Query/Table, Zustand, React Hook Form + Zod. Backend Java nằm ở ../backend.

## Chạy

```sh
npm ci
npm run dev
```

Mở http://localhost:5173. Vite chuyển `/api`, `/v3`, `/swagger-ui` sang backend http://127.0.0.1:8090. Nếu cổng thay đổi, chỉnh vite.config.ts. Đăng nhập `admin` / `Demo@123` hoặc chọn vai trò chuyên môn. Mật khẩu và token chỉ giữ trong bộ nhớ phiên giao diện.

SSO: backend phải chạy profile keycloak hoặc ./run.ps1 -Sso; Keycloak phải có realm his / client his-frontend. Frontend dùng Authorization Code + PKCE, tự nhận callback và refresh token. `VITE_KEYCLOAK_URL` mặc định http://localhost:8180. Địa chỉ redirect hợp lệ: http://localhost:5173 và http://localhost:8088. Không dùng 127.0.0.1 để đăng nhập SSO nếu chưa thêm redirect tương ứng.

## Các lệnh

```sh
npm run build
npm test
npm run test:e2e
npm run generate:api
```

- Build kiểm tra TypeScript rồi tạo dist.
- Vitest kiểm tra tính viện phí hiển thị (giá chênh lệch/BHYT demo/miễn giảm).
- Playwright có luồng API ngoại trú, BHYT/PDF, hoàn, kho, nội trú/care và kiểm tra màn hình. Cần backend 8090, Vite 5173 chạy sẵn. Bài UI dùng Chrome đã cài (channel chrome). Nếu chạy CI không có Chrome, cài trình duyệt Playwright và đổi channel trong ui.spec.ts.
- Các bài E2E tạo dữ liệu TEST FLOW / E2E DEMO và để lại trong DB để tra cứu.
- generate:api lấy OpenAPI từ backend và ghi src/generated/api.d.ts. Header mặc định là tài khoản demo; profile chỉ JWT thì truyền HIS_AUTH='Bearer ...' qua môi trường. Không đưa token vào mã nguồn. Form tạo NB có kiểm tra kiểu với schema đã sinh; các màn hình còn lại dùng types.ts, chưa toàn bộ client tự sinh.

## Cấu trúc

Thiết kế giao diện và nguồn HIS/EHR đã tham khảo: [UI-DESIGN.md](docs/UI-DESIGN.md). Khung mới dùng `ClinicalShell`, hàng đợi `ClinicalQueue`, tổng quan `WorkOverview` và hệ màu trong `clinical.css`.

- src/App.tsx: điều phối màn hình, hồ sơ theo đợt, thao tác nghiệp vụ và form.
- src/api.ts: REST có xác thực, Keycloak/PKCE, PDF.
- src/types.ts: mô hình giao diện, nhãn và công thức viện phí demo.
- src/LedgerTable.tsx: sổ chứng từ dùng TanStack Table (lọc/sắp xếp/phân trang).
- src/generated/api.d.ts: kiểu OpenAPI sinh từ backend.
- e2e/: Playwright; src/billing.test.ts: Vitest.
- nginx.conf / Dockerfile: build và chạy qua Nginx, proxy tới service backend.

Các màn hình dùng cùng dữ liệu máy chủ; không dùng localStorage làm DB. SSE xác thực qua fetch cập nhật Query cache, polling 15 giây dự phòng. Care task polling 10 giây. Cổng người bệnh dùng dữ liệu riêng theo tài khoản và tự cập nhật mỗi 15 giây. Chưa có cập nhật ảnh PACS hoặc ứng dụng mobile riêng.

## Bài thực hành nhanh

1. Tiếp nhận & hàng đợi: tạo hồ sơ, chọn hồ sơ → tiếp nhận → phân phòng / ưu tiên.
2. Thu ngân: thanh toán khám ngoại trú trước khám; có thể chỉ định CLS rồi thanh toán bổ sung.
3. Khám & bệnh án: chẩn đoán, kết luận, chỉ định CLS. CLS: nhận/lấy mẫu → thực hiện → trả kết quả.
4. Tạm ứng 500.000đ, tổng DV 300.000đ → thanh toán hoàn dư 200.000đ. Thử riêng miễn giảm 30%, tài trợ 120.000đ, nguồn khác 50.000đ.
5. Nội trú: bác sĩ chỉ định nhập viện → tiếp đón lập BA → thu ngân tạm ứng → điều dưỡng nhận bệnh/xếp giường → y lệnh/CLS/chăm sóc → thu ngân quyết toán → bác sĩ kết thúc → tiếp đón lưu trữ.
6. Điều dưỡng phụ trách suất ăn; kỹ thuật viên phụ trách phiếu máu mô phỏng. Dược duyệt trả thuốc. Điều dưỡng xác nhận nhận/dùng.

BHYT, thuốc và hỗ trợ nội trú là mô phỏng đào tạo. Các giới hạn chi tiết được ghi trong README backend và màn hình Quy trình & hướng dẫn.
## Không gian theo vai trò

Mở `/client`, `/doctor`, `/cashier`, `/admin` hoặc các đường dẫn nhân viên tương ứng. Đăng nhập sẽ chuyển về không gian của vai trò nếu mở trang gốc. Tài khoản người bệnh: patient / patient2, mật khẩu Demo@123. Hai tài khoản liên kết với hai hồ sơ khác nhau; backend chặn người bệnh truy cập API nhân viên và dữ liệu NB khác. Menu của bác sĩ/thu ngân không chứa phân hệ ngoài công việc.

Bảng phân quyền theo sơ đồ và giới hạn chuyên môn xem [ROLES.md](../backend/docs/ROLES.md). Cổng người bệnh có lịch hẹn, kết quả đã trả, lịch sử khám, đơn thuốc và chứng từ riêng; chưa thanh toán online. Khi cập nhật một Keycloak đã tồn tại từ phiên bản cũ, chạy `node backend/scripts/sync-portal-sso.mjs` từ thư mục gốc để tạo tài khoản demo (đọc thông tin quản trị từ backend/.env).


Phân quyền hiện có 8 vai trò theo ROLES.md: người bệnh, tiếp đón (kiêm hồ sơ BA), bác sĩ (nội/ngoại trú/cấp cứu), điều dưỡng (kiêm suất ăn), kỹ thuật viên (kiêm phiếu máu), thu ngân, dược và quản trị. Các tên KHTH/dinh dưỡng/ngân hàng máu trong luồng là công việc, không còn là tài khoản riêng.

## Trang chủ người bệnh

`/client` có bảng điều khiển nền xanh navy và sáu ô minh họa: đặt lịch, lịch hẹn, kết quả khám, đơn thuốc, chi phí/chứng từ và hồ sơ cá nhân. Bố cục ba cột ở máy tính, hai cột ở màn hình vừa và một cột ở điện thoại nhỏ. Các nút hỗ trợ bàn phím, nhãn truy cập rõ ràng; bảng lịch hẹn cuộn ngang trên màn hình hẹp.

`e2e/patient-dashboard.spec.ts` kiểm tra điều hướng đủ sáu ô và giao diện 390px; `e2e/roles.spec.ts` kiểm tra đặt lịch thật qua API và phân tách hồ sơ hai tài khoản người bệnh.
