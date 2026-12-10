param([Parameter(Mandatory=$true)][string]$SqlFile,[switch]$Backup)
$ErrorActionPreference='Stop'
$settings=@{}
foreach($file in @('../.env','../.env.postgres18')) { Get-Content -LiteralPath (Join-Path $PSScriptRoot $file) | ForEach-Object {
  $entry=$_.Split('=',2)
  if($entry.Length -eq 2){$settings[$entry[0]]=$entry[1]}
} }
$connection=[Uri]($settings['DB_URL'] -replace '^jdbc:','')
if($connection.Host -ne 'localhost' -or $connection.AbsolutePath -ne '/his_demo'){throw 'Expected local his_demo database'}
try {
  $env:PGPASSWORD=$settings['DB_PASSWORD'];$env:PGCLIENTENCODING='UTF8';$env:PGCONNECT_TIMEOUT='10'
  if($Backup) {
    $backupPath=Join-Path $PSScriptRoot ('../backups/before-sample-cleanup-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.dump')
    & 'C:/Program Files/PostgreSQL/18/bin/pg_dump.exe' -w -h $connection.Host -p $connection.Port -U $settings['DB_USER'] -d his_demo -Fc -f $backupPath
    if($LASTEXITCODE -ne 0){throw 'Backup failed; cleanup cancelled'}
    Write-Output ('Backup: '+[IO.Path]::GetFullPath($backupPath))
  }
  & 'C:/Program Files/PostgreSQL/18/bin/psql.exe' -X -w -h $connection.Host -p $connection.Port -U $settings['DB_USER'] -d his_demo -v ON_ERROR_STOP=1 -f $SqlFile
  if($LASTEXITCODE -ne 0){throw 'Database operation failed'}
} finally {Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue}
