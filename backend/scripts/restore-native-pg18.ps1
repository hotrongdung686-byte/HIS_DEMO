param([string]$BackupFile='backups/his-before-pg18.backup')
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$pgTools='C:/Program Files/PostgreSQL/18/bin'
if(!(Test-Path -LiteralPath "$pgTools/pg_restore.exe")){throw 'Không tìm thấy bộ công cụ PostgreSQL 18.'}
if(!(Test-Path -LiteralPath $BackupFile)){throw 'Không tìm thấy bản sao lưu.'}
$entries=@{}
Get-Content -LiteralPath '.env' | ForEach-Object { $pair=$_.Split('=',2); if($pair.Length -eq 2){$entries[$pair[0]]=$pair[1]} }
if(!$entries['DB_PASSWORD']){throw 'Thiếu DB_PASSWORD trong .env.'}
$previousPassword=$env:PGPASSWORD
try {
 $env:PGPASSWORD=$entries['DB_PASSWORD']
 $pgArgs=@('-h','localhost','-p','5433','-U','his_demo_app','-d','his_demo','-w')
 $tableCount=& "$pgTools/psql.exe" @pgArgs -At -v ON_ERROR_STOP=1 -c "select count(*) from information_schema.tables where table_schema='public'"
 if($LASTEXITCODE -ne 0){throw 'Chưa kết nối được his_demo bằng tài khoản ứng dụng.'}
 if([int]$tableCount -ne 0){throw 'Database đích đã có bảng. Dừng để bảo vệ dữ liệu hiện có.'}
 & "$pgTools/pg_restore.exe" @pgArgs --no-owner --no-acl --single-transaction --exit-on-error $BackupFile
 if($LASTEXITCODE -ne 0){throw 'Nhập dữ liệu thất bại; giao dịch đã được hoàn tác.'}
 & "$pgTools/psql.exe" @pgArgs -v ON_ERROR_STOP=1 -c "select version(); select 'patients' as dataset,count(*) from his_patient union all select 'encounters',count(*) from his_encounter union all select 'appointments',count(*) from his_appointment;"
 if($LASTEXITCODE -ne 0){throw 'Không kiểm tra được dữ liệu sau khi nhập.'}
 @('DB_URL=jdbc:postgresql://localhost:5433/his_demo','DB_USER=his_demo_app') | Set-Content -LiteralPath '.env.postgres18' -Encoding utf8
 Write-Output 'Đã nhập dữ liệu. run.ps1 sẽ dùng PostgreSQL 18; -PostgresTarget docker để dùng lại Docker.'
} finally { $env:PGPASSWORD=$previousPassword }
