# Hướng dẫn triển khai HIS One lên máy chủ thử nghiệm (Linux / VPS)

Tài liệu này mô tả cách dựng HIS One trên môi trường thử nghiệm (staging) bằng Docker Compose, Nginx reverse proxy, PostgreSQL, Redis, RabbitMQ, Keycloak, Prometheus và Grafana.

> **Lưu ý phạm vi đồ án**: Hệ thống chỉ phục vụ đồ án tốt nghiệp và thử nghiệm nội bộ. Không sử dụng bản cấu hình này cho vận hành lâm sàng bệnh viện thật; BHYT, thanh toán MoMo/VNPay, LIS/PACS và kho thuốc là mô phỏng/sandbox.

## 1. Kiến trúc mạng khi triển khai thử nghiệm

- **Chỉ mở cổng 80/443 tại `proxy` (Nginx)** ra ngoài.
- **Không mở trực tiếp ra Internet**: `postgres` (5432), `redis` (6379), `rabbitmq` (5672/15672), `prometheus` (9090), `grafana` (3000) và `backend` (8080/9091) nằm trong mạng Docker `internal: true`.
- `grafana` được truy cập qua `backend` (`/grafana/**`) với cookie `HttpOnly` + `SameSite=Strict` + kiểm tra vai trò (`CASHIER` / `ADMIN`).
- `backend` chạy profile `postgres,keycloak,staging` (`hibernate.ddl-auto=validate`) kết hợp `SchemaMigration` (`V1__baseline_schema.sql`, `V2__indexes.sql`) trước khi Hibernate khởi động.

## 2. Chuẩn bị máy chủ Linux / VPS

- Docker Engine 24+ và Docker Compose v2 (`docker compose version`).
- Mở firewall cho SSH (22), HTTP (80) và HTTPS (443). Không mở 5432, 6379, 5672, 9090, 3000, 8090, 8180.

## 3. Cấu hình biến môi trường

Tại thư mục `backend`:

```bash
cp .env.staging.example .env.staging
chmod 600 .env.staging
```

Chỉnh các giá trị trong `.env.staging` (không commit vào Git):

- Mật khẩu mạnh cho `DB_PASSWORD`, `RABBIT_PASSWORD`, `KEYCLOAK_ADMIN_PASSWORD`, `GRAFANA_PASSWORD`, `GRAFANA_VIEWER_PASSWORD`.
- Nếu có domain (ví dụ `his.example.com`):
  - `STAGING_DOMAIN=his.example.com`
  - `HIS_FRONTEND_URL=https://his.example.com`
  - `HIS_ALLOWED_ORIGINS=https://his.example.com`
  - `VITE_KEYCLOAK_URL=https://his.example.com/auth`
  - `KEYCLOAK_ISSUER=https://his.example.com/auth/realms/his`
  - `GF_SERVER_ROOT_URL=https://his.example.com/grafana/`
  - `PAYMENT_FRONTEND_URL=https://his.example.com`
  - `PAYMENT_PUBLIC_BASE_URL=https://his.example.com`
- Cập nhật `redirectUris` và `webOrigins` trong `backend/infra/keycloak/his-realm.json` (hoặc trong giao diện quản trị Keycloak tại `/auth/admin/`) để cho phép domain staging.

### Bật HTTPS khi có chứng thư TLS

Đặt `fullchain.pem` và `privkey.pem` (ví dụ từ Certbot/Let's Encrypt) vào `backend/infra/nginx/certs/`, sau đó tạo `staging.conf` từ `backend/infra/nginx/staging-tls.conf.template` (thay `${STAGING_DOMAIN}` bằng domain thật).

## 4. Khởi chạy và thiết lập Grafana Viewer

```bash
cd backend
docker compose -f compose.staging.yml --env-file .env.staging up -d --build
```

Kiểm tra trạng thái các container:

```bash
docker compose -f compose.staging.yml --env-file .env.staging ps
```

Tạo tài khoản `his-viewer` trong Grafana (chỉ có quyền Viewer, khớp với `GRAFANA_VIEWER_USER` / `GRAFANA_VIEWER_PASSWORD` trong `.env.staging`):

```bash
docker compose -f compose.staging.yml --env-file .env.staging exec grafana \
  curl -sS -u "admin:${GRAFANA_PASSWORD}" -X POST http://127.0.0.1:3000/api/admin/users \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"HIS Viewer\",\"login\":\"his-viewer\",\"password\":\"${GRAFANA_VIEWER_PASSWORD}\"}"
```

## 5. Sao lưu, khôi phục và cập nhật phiên bản

Cấp quyền thực thi cho script (trên Linux):

```bash
chmod +x backend/scripts/staging-*.sh
```

- **Sao lưu PostgreSQL**:
  ```bash
  ./backend/scripts/staging-backup.sh
  ```
  Tệp dump được lưu tại `backend/backups/his-staging-YYYYMMDD-HHMMSS.dump`.

- **Khôi phục PostgreSQL**:
  ```bash
  ./backend/scripts/staging-restore.sh backend/backups/his-staging-YYYYMMDD-HHMMSS.dump
  ```

- **Cập nhật phiên bản (có sao lưu tự động trước khi build/rollout)**:
  ```bash
  ./backend/scripts/staging-update.sh
  ```

## 6. CI/CD có kiểm soát

File `backend/ci.gitlab.yml` gồm 3 stage:
1. `test`: chạy `mvn -B verify` (backend) và `npm ci && npm test && npm run build` (frontend).
2. `build`: kiểm tra cú pháp `compose.staging.yml`.
3. `deploy_staging`: chạy thủ công (`when: manual`) trên nhánh `main`, yêu cầu cấu hình biến bảo mật `STAGING_HOST`, `STAGING_USER`, `STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS`, `STAGING_DIR` trên GitLab CI. Không tự triển khai khi chưa có thông tin máy chủ và quyền truy cập.
