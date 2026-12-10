# HIS backend

Java 21, Spring Boot 3.5.6, Spring Security, JPA/Validation. Modular monolith: reception, clinical, ancillary, inpatient, pharmacy, billing, insurance, reporting, integration. Phần điều phối giao dịch dùng chung nằm trong shared/Workflow; tách service nội bộ tiếp khi mở rộng, chưa phải microservices độc lập.

## Mở bản demo đang chạy

Hướng dẫn [chatbot Gemini, sáng/tối và nhập nhanh ngày sinh/BHYT](docs/CHATBOT-AND-INTAKE.md).

- Frontend: http://localhost:5173
- REST/OpenAPI: http://localhost:8090/v3/api-docs
- Swagger: http://localhost:8090/swagger-ui/index.html
- Keycloak: http://localhost:8180, realm `his`
- Tài khoản: `admin`, `reception`, `doctor`, `nurse`, `cashier`, `pharmacist`, `technician`, `patient`. Mật khẩu thực hành: `Demo@123`.

## Chạy tại máy Windows (khuyến nghị cho máy hiện tại)

Có Java 21, Maven 3.6.3+, Node 22+, Docker Desktop.

1. Trong backend, tạo `.env` từ `.env.example` và điền mật khẩu. Phiên làm việc này đã tạo `.env` riêng, không ghi mật khẩu vào mã nguồn.
2. Chạy `docker compose --project-name his-demo up -d postgres redis rabbitmq keycloak`.
3. Chạy `./run.ps1 -Database postgres -Sso -Build`. Script dùng Java tại `C:/Program Files/Java/jdk-21`; chỉnh JAVA_HOME trong script nếu cài nơi khác. Dừng bằng Ctrl+C.
4. Ở cửa sổ thứ hai: `cd ../frontend`, `npm ci`, `npm run dev`.
5. Mở http://localhost:5173. Đăng nhập tài khoản demo hoặc nút SSO.

Không dùng Docker: `./run.ps1 -Database local -Build` dùng H2 lưu tại backend/data. Không bật Redis/RabbitMQ trong chế độ này. H2 chỉ là phương án chạy nhanh; PostgreSQL là cấu hình dữ liệu chính.

Cổng riêng: PostgreSQL 15432, Redis 16379, RabbitMQ AMQP 15673 / giao diện 15672. Backend 8090 để tránh xung đột ứng dụng có sẵn ở 8080. Dữ liệu PostgreSQL nằm trong volume `his-demo_pgdata`.

## Chạy toàn bộ bằng Docker

Dừng backend và Vite đang chạy trước nếu trùng cổng. Tại backend:

```sh
docker compose --project-name his-demo up -d --build
```

Mở http://localhost:8088. Nhấn SSO để dùng Keycloak. Trong cấu hình Docker, backend chỉ chấp nhận JWT Keycloak; tài khoản Basic chỉ dùng khi chạy trực tiếp với profile local/postgres. Keycloak là chế độ phát triển, tài khoản demo được import từ infra/keycloak/his-realm.json. `.env` chứa mật khẩu quản trị Keycloak/RabbitMQ; không đưa file này vào Git.

Dockerfile build Java/Node từ mã nguồn. Image và cấu hình được cung cấp; quy trình build toàn bộ image cần tải thư viện từ registry. Các dịch vụ phụ trợ đã được khởi động trên máy này; xem `docker compose --project-name his-demo ps`.

## Các luồng đã có

- Hồ sơ NB tách với đợt khám; một đợt đang mở mỗi NB; hàng đợi có ưu tiên, gọi số và lịch hẹn/tiếp đón.
- Ngoại trú dịch vụ/BHYT: ghi thông tin thẻ, phân phòng, thu chi phí, bệnh án/sinh hiệu/chẩn đoán, DVKT, lấy mẫu, kết quả, kết luận, chuyển phòng/tuyến, chỉ định nhập viện, trả thẻ, đơn thuốc/cấp phát.
- Nội trú: chỉ định nhập viện → thanh toán ngoại trú → tiếp đón lập BA → tạm ứng → nhận bệnh/xếp giường → diễn biến/y lệnh/CLS → quyết toán/hoàn dư → ra viện → tiếp đón lưu trữ. Dịch vụ nội trú có thể thực hiện trước quyết toán; ngoại trú cần thanh toán trước thực hiện.
- Kho: lập phiếu → duyệt xuất → hàng đang chuyển → xác nhận nhập. Kiểm soát số lượng, không âm tồn, chống duyệt/nhập lặp.
- Phiếu lĩnh/trả máu, suất ăn, trả thuốc: yêu cầu → vai trò tương ứng kiểm tra/duyệt → cấp → điều dưỡng nhận/dùng. Trả thuốc chỉ cho đơn đã cấp, tổng trả không vượt số cấp; xác nhận trả tăng tồn kho phát.
- Viện phí: tạm ứng, miễn giảm, tài trợ, nguồn khác, thanh toán nhiều đợt dịch vụ, yêu cầu/duyệt hoàn theo phần NB đã trả, sổ thu/chi, PDF phiếu thu/phiếu khám/đơn thuốc.
- SSE cập nhật giao diện sau giao dịch, cộng polling dự phòng. Audit ghi tác nhân xác thực, thời gian, hành động. Các entity có optimistic locking; đợt khám và tiếp nhận khóa giao dịch; giường có ràng buộc duy nhất tại DB.

## BHYT và giới hạn mô phỏng

BHYT demo = min(giá dịch vụ, giá danh mục mô phỏng) × tỷ lệ 80/95/100%. Phần giá chênh lệch do NB chi trả. Miễn giảm tính trên phần NB trả; trừ tài trợ/nguồn khác sau đó. Không hỗ trợ âm nghĩa vụ thanh toán. Hoàn dịch vụ theo phân bổ số tiền NB thực trả, giữ chứng từ gốc và lập phiếu chi riêng.

Chưa triển khai đầy đủ quy định tuyến/trái tuyến, trần, định mức, XML giám định, chữ ký số, hóa đơn điện tử hoặc thanh toán ngân hàng. Chưa tích hợp LIS/PACS/HL7/FHIR thật; outbox là điểm tích hợp, chưa có bộ chuyển đổi và xác nhận từ hệ thống ngoài. Thuốc dùng mặt hàng mô phỏng chưa tính viện phí; máu/suất ăn là luồng chứng từ, chưa quản lý lô máu, mã túi, đối chiếu tại giường hay thực đơn/định mức. Chưa có quản lý phẫu thuật đầy đủ ngoài chỉ định thủ thuật.

DB đang dùng Hibernate schema update cho demo; cần migration có kiểm soát và sao lưu trước khi phát triển triển khai thật. `/api/state` tải toàn bộ dữ liệu cho dữ liệu nhỏ, chưa có phân trang phía server hoặc giới hạn truy cập theo khoa. Phân quyền hiện kiểm soát thao tác nghiệp vụ theo vai trò. Không dùng bản demo để vận hành bệnh viện thật.

## Công nghệ bổ trợ

- **Keycloak:** OIDC Authorization Code + PKCE, JWT kiểm chữ ký/issuer; `-Sso` cho chạy trực tiếp hỗ trợ Basic demo và Bearer. Profile `keycloak` chỉ dùng Bearer. Frontend không lưu token/mật khẩu vào localStorage.
- **Redis:** cache danh mục `/api/catalog` 15 phút khi `HIS_REDIS_CACHE_ENABLED=true`. Dữ liệu nghiệp vụ vẫn ở PostgreSQL.
- **Elasticsearch:** `docker compose --profile search up -d elasticsearch`. Bật `HIS_SEARCH_ENABLED=true` và `HIS_ELASTICSEARCH_URL=http://localhost:9200` ở backend trực tiếp. Admin gọi POST `/api/patients/search-index`, tìm qua GET `/api/patients/search?q=...`. Chưa tự đồng bộ chỉ mục khi thay dữ liệu và chưa có ICD/thuốc; giao diện hiện lọc dữ liệu nhỏ tại client.
- **RabbitMQ:** outbox cùng transaction; gửi có publisher confirm, event id trong message id. Tối đa 5 lần thử; consumer ngoài phải chống lặp theo id. Cấu hình exchange `his.events` / queue `his.integration`. Giao diện Audit hiển thị trạng thái. Chưa có hàng đợi xử lý lại thủ công sau 5 lần lỗi.
- **Prometheus/Grafana:** `docker compose --profile monitoring up -d prometheus grafana`. Prometheus cấu hình mặc định scrape backend:9091 khi backend chạy trong Docker. Nếu backend chạy tại host, đổi target trong infra/prometheus.yml thành host.docker.internal:9091. Grafana ở localhost:3000; thêm datasource http://prometheus:9090. Chưa có dashboard nghiệp vụ dựng sẵn.
- **ELK:** có Elasticsearch, Logstash, Kibana trong profile search/logs và pipeline JSON TCP 5044. Backend có Logstash JSON TCP appender ở profile `logs`. Dùng `docker compose -f compose.yml -f infra/compose.logs.yml --profile search --profile logs up -d --build` để nối pipeline; Kibana localhost:5601, tạo data view `his-logs-*`. Chưa chạy xác minh toàn bộ ELK trong phiên này. Không log nội dung request/token.
- **CI/CD:** `ci.gitlab.yml` chạy Java tests, frontend tests/build, kiểm tra cấu hình Docker và có job `deploy_staging` chạy thủ công. Hướng dẫn triển khai máy chủ thử nghiệm Linux/VPS tại [STAGING-DEPLOY.md](docs/STAGING-DEPLOY.md).

## Kiểm thử

```sh
mvn test
mvn package
```

Frontend có Vitest và Playwright (API + UI), xem README bên frontend. Tests API chạy với dữ liệu giả lập TEST/E2E trong DB đang chọn, không tự xóa dữ liệu test.

PDF dùng font Unicode theo biến `PDF_FONT`, mặc định Arial tại Windows hoặc DejaVuSans trong Docker/Linux.

## Nguồn tham khảo kỹ thuật

- https://docs.spring.io/spring-boot/3.5/system-requirements.html
- https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html
- https://ant.design/docs/react/getting-started/
- https://openmrs.org/product/
- https://www.bahmni.org/feature-list

Luồng nghiệp vụ chính được chuyển từ ba sơ đồ ngoại trú có/không BHYT và nội trú do bạn cung cấp.


Phân quyền hiện có 8 vai trò theo ROLES.md: người bệnh, tiếp đón (kiêm hồ sơ BA), bác sĩ (nội/ngoại trú/cấp cứu), điều dưỡng (kiêm suất ăn), kỹ thuật viên (kiêm phiếu máu), thu ngân, dược và quản trị. Các tên KHTH/dinh dưỡng/ngân hàng máu trong luồng là công việc, không còn là tài khoản riêng.

## PostgreSQL 18 cài trực tiếp trên Windows

Máy hiện tại có PostgreSQL 18 tại cổng 5433. Quy trình nhập dữ liệu và cấu hình kết nối riêng được ghi tại [POSTGRESQL18.md](docs/POSTGRESQL18.md). Khi đã có `.env.postgres18` sau khi phục hồi thành công, `run.ps1` tự ưu tiên database này; dùng `-PostgresTarget docker` để chọn database Docker.
