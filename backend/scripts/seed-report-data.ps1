$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$settings=@{}
foreach($file in @('.env','.env.postgres18')){Get-Content -LiteralPath $file | ForEach-Object {$entry=$_.Split('=',2);if($entry.Length -eq 2){$settings[$entry[0]]=$entry[1]}}}
$connection=[Uri]($settings['DB_URL'] -replace '^jdbc:','')
if($connection.Host -ne 'localhost' -or $connection.AbsolutePath -ne '/his_demo'){throw 'Chỉ nạp mẫu vào database HIS Demo cục bộ đã chỉ định'}
try{
 $env:PGPASSWORD=$settings['DB_PASSWORD'];$env:PGCLIENTENCODING='UTF8'
 & 'C:/Program Files/PostgreSQL/18/bin/psql.exe' -X -h $connection.Host -p $connection.Port -U $settings['DB_USER'] -d 'his_demo' -v ON_ERROR_STOP=1 -f 'scripts/seed-report-data.sql'
 if($LASTEXITCODE -ne 0){throw 'Nạp mẫu thất bại; giao dịch database đã được hủy'}
}finally{Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue}
