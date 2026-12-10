param([ValidateSet('local','postgres')][string]$Database='postgres',[ValidateSet('auto','native','docker')][string]$PostgresTarget='auto',[switch]$Sso,[switch]$Build)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:JAVA_HOME='C:/Program Files/Java/jdk-21'
$env:SPRING_PROFILES_ACTIVE=$Database
if($Database -eq 'postgres') {
 if(!(Test-Path -LiteralPath '.env')) {throw 'Tạo .env từ .env.example trước khi chạy.'}
 Get-Content -LiteralPath '.env' | ForEach-Object { $entry=$_.Split('=',2); if($entry[0] -eq 'DB_PASSWORD'){$env:DB_PASSWORD=$entry[1]}; if($entry[0] -eq 'RABBIT_PASSWORD'){$env:SPRING_RABBITMQ_PASSWORD=$entry[1]} }
 $env:DB_URL='jdbc:postgresql://localhost:15432/his';$env:DB_USER='his'
 if($PostgresTarget -eq 'native' -or ($PostgresTarget -eq 'auto' -and (Test-Path -LiteralPath '.env.postgres18'))) {
  if(!(Test-Path -LiteralPath '.env.postgres18')){throw 'Chưa có .env.postgres18. Xem docs/POSTGRESQL18.md.'}
  Get-Content -LiteralPath '.env.postgres18' | ForEach-Object { $entry=$_.Split('=',2); if($entry.Length -eq 2 -and $entry[0] -in @('DB_URL','DB_USER','DB_PASSWORD')){[Environment]::SetEnvironmentVariable($entry[0],$entry[1],'Process')} }
 }
 $env:SPRING_DATA_REDIS_HOST='localhost';$env:SPRING_DATA_REDIS_PORT='16379';$env:HIS_REDIS_CACHE_ENABLED='true'
 $env:SPRING_RABBITMQ_HOST='localhost';$env:SPRING_RABBITMQ_PORT='15673';$env:SPRING_RABBITMQ_USERNAME='his';$env:SPRING_RABBITMQ_PUBLISHER_CONFIRM_TYPE='correlated';$env:HIS_INTEGRATIONS_ENABLED='true'
}
if($Database -eq 'local'){$env:HIS_REDIS_CACHE_ENABLED='false';$env:HIS_INTEGRATIONS_ENABLED='false'}
if(Test-Path -LiteralPath '.env.ai') {
 Get-Content -LiteralPath '.env.ai' | ForEach-Object {
  $entry=$_.Split('=',2)
  if($entry.Length -eq 2 -and $entry[0] -in @('GEMINI_ENABLED','GEMINI_API_KEY','GEMINI_MODEL')){[Environment]::SetEnvironmentVariable($entry[0],$entry[1],'Process')}
 }
}
if(Test-Path -LiteralPath '.env.monitoring') {
 Get-Content -LiteralPath '.env.monitoring' | ForEach-Object {
  $entry=$_.Split('=',2)
  if($entry.Length -eq 2 -and $entry[0] -match '^(GRAFANA_URL|GRAFANA_VIEWER_USER|GRAFANA_VIEWER_PASSWORD|HIS_FRONTEND_URL)$') {
   [Environment]::SetEnvironmentVariable($entry[0],$entry[1],'Process')
  }
 }
}
if(Test-Path -LiteralPath '.env.payments') {
 Get-Content -LiteralPath '.env.payments' | ForEach-Object {
  $entry=$_.Split('=',2)
  if($entry.Length -eq 2 -and $entry[0] -match '^(VNPAY_URL|VNPAY_TMN_CODE|VNPAY_HASH_SECRET|MOMO_ENDPOINT|MOMO_PARTNER_CODE|MOMO_ACCESS_KEY|MOMO_SECRET_KEY|PAYMENT_PUBLIC_BASE_URL|PAYMENT_FRONTEND_URL)$') {
   [Environment]::SetEnvironmentVariable($entry[0],$entry[1],'Process')
  }
 }
}
$env:HIS_SSO_ENABLED=if($Sso){'true'}else{'false'}
if($Build -or !(Test-Path -LiteralPath 'target/his-backend-1.0.0.jar')){
 $mavenCommand=Get-Command mvn.cmd -ErrorAction SilentlyContinue
 $mavenPath=if($mavenCommand){$mavenCommand.Source}else{(Get-ChildItem -LiteralPath "$env:USERPROFILE/.m2/wrapper/dists" -Filter mvn.cmd -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1).FullName}
 if(!$mavenPath){throw 'Cần Maven 3.6.3+ hoặc dùng Docker theo README.'}
 & $mavenPath -B package
 if($LASTEXITCODE -ne 0){throw 'Biên dịch/kiểm thử không thành công'}
}
& "$env:JAVA_HOME/bin/java.exe" -jar target/his-backend-1.0.0.jar
