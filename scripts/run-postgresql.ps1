# Start local PostgreSQL 18 and verify the database from .env.
param(
  [switch]$Stop
)

$ErrorActionPreference = "Stop"
$pgBin = "C:\Program Files\PostgreSQL\18\bin"
$pgCtl = Join-Path $pgBin "pg_ctl.exe"
$psql = Join-Path $pgBin "psql.exe"
$dataDir = "C:\Program Files\PostgreSQL\18\data"
$logFile = Join-Path $env:TEMP "postgresql.log"
$root = Split-Path -Parent $PSScriptRoot

if ($Stop) {
  & $pgCtl stop -D $dataDir -m fast
  exit $LASTEXITCODE
}

if (-not (Test-Path $pgCtl) -or -not (Test-Path $psql)) {
  throw "PostgreSQL 18 est introuvable dans $pgBin"
}

$listening = Test-NetConnection localhost -Port 5432 -InformationLevel Quiet
if (-not $listening) {
  & $pgCtl start -D $dataDir -l $logFile
  if ($LASTEXITCODE -ne 0) { throw "Impossible de demarrer PostgreSQL. Journal : $logFile" }
}

for ($i = 0; $i -lt 30; $i++) {
  if (Test-NetConnection localhost -Port 5432 -InformationLevel Quiet) { break }
  Start-Sleep -Milliseconds 250
}

$envFile = Join-Path $root ".env"
if (-not (Test-Path $envFile)) { throw "Fichier .env introuvable : $envFile" }

$databaseUrlLine = Get-Content $envFile | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
if (-not $databaseUrlLine) { throw "DATABASE_URL est absent de .env" }

$databaseUrl = $databaseUrlLine.Substring("DATABASE_URL=".Length).Trim().Trim('"')
$uri = [System.Uri]::new($databaseUrl)
$userInfo = $uri.UserInfo -split ":", 2
if ($userInfo.Count -ne 2) { throw "DATABASE_URL doit contenir un nom d'utilisateur et un mot de passe" }

$env:PGPASSWORD = [System.Uri]::UnescapeDataString($userInfo[1])
$database = $uri.AbsolutePath.TrimStart("/")
$hostName = $uri.Host
$port = $uri.Port
$user = [System.Uri]::UnescapeDataString($userInfo[0])

& $psql "-h" $hostName "-p" "$port" "-U" $user "-d" $database "-v" "ON_ERROR_STOP=1" "-c" "select current_database(), current_user, current_timestamp;"
$exitCode = $LASTEXITCODE
Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue

if ($exitCode -ne 0) { throw "Connexion PostgreSQL impossible. Verifiez DATABASE_URL dans .env" }
