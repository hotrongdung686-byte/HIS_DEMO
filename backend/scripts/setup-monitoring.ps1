$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$settings=@{}
Get-Content -LiteralPath '.env' | ForEach-Object { $pair=$_.Split('=',2); if($pair.Length -eq 2){$settings[$pair[0]]=$pair[1]} }
if(!$settings['GRAFANA_PASSWORD']){throw 'Chưa cấu hình mật khẩu quản trị Grafana trong .env'}
$viewerSettings=@{}
if(Test-Path -LiteralPath '.env.monitoring'){
 Get-Content -LiteralPath '.env.monitoring' | ForEach-Object { $pair=$_.Split('=',2); if($pair.Length -eq 2){$viewerSettings[$pair[0]]=$pair[1]} }
}
if(!$viewerSettings['GRAFANA_VIEWER_PASSWORD']){
 $bytes=New-Object byte[] 32
 $rng=[Security.Cryptography.RandomNumberGenerator]::Create();$rng.GetBytes($bytes);$rng.Dispose()
 $viewerSettings['GRAFANA_VIEWER_PASSWORD']=[Convert]::ToBase64String($bytes)
 @('GRAFANA_URL=http://localhost:3300','GRAFANA_VIEWER_USER=his-viewer',('GRAFANA_VIEWER_PASSWORD='+$viewerSettings['GRAFANA_VIEWER_PASSWORD']),'HIS_FRONTEND_URL=http://localhost:5173') | Set-Content -LiteralPath '.env.monitoring' -Encoding utf8
}
$auth=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('admin:'+$settings['GRAFANA_PASSWORD']))
$headers=@{Authorization='Basic '+$auth}
$base='http://localhost:3300/grafana/api'
$users=Invoke-RestMethod -Uri "$base/org/users" -Headers $headers
$viewer=$users | Where-Object {$_.login -eq 'his-viewer'} | Select-Object -First 1
if(!$viewer){
 $body=@{name='HIS dashboard viewer';email='his-viewer@localhost';login='his-viewer';password=$viewerSettings['GRAFANA_VIEWER_PASSWORD'];OrgId=1} | ConvertTo-Json
 $created=Invoke-RestMethod -Uri "$base/admin/users" -Method Post -Headers $headers -ContentType 'application/json' -Body $body
 $viewerId=$created.id
}else{
 $viewerId=$viewer.userId
 $body=@{password=$viewerSettings['GRAFANA_VIEWER_PASSWORD']} | ConvertTo-Json
 $null=Invoke-RestMethod -Uri "$base/admin/users/$viewerId/password" -Method Put -Headers $headers -ContentType 'application/json' -Body $body
}
$null=Invoke-RestMethod -Uri "$base/org/users/$viewerId" -Method Patch -Headers $headers -ContentType 'application/json' -Body '{"role":"Viewer"}'
Write-Output 'Grafana: tài khoản chỉ xem đã sẵn sàng. Khởi động lại backend để nhận cấu hình.'
