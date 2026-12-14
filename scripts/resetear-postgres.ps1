# Restablece la clave del usuario postgres en una instalación local
# y crea la base/usuario de la aplicación carniceria.
# Debe ejecutarse como Administrador.

$ErrorActionPreference = "Stop"
$pgBin = "C:\Program Files\PostgreSQL\16\bin"
$pgData = "C:\Program Files\PostgreSQL\16\data"
$hba = Join-Path $pgData "pg_hba.conf"
$backup = Join-Path $pgData "pg_hba.conf.bak-carniceria"
$nuevaClave = "carniceria"

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Ejecute este script como Administrador (clic derecho en PowerShell -> Ejecutar como administrador)."
}

Copy-Item $hba $backup -Force
$content = Get-Content $hba -Raw
$content = $content -replace 'host\s+all\s+all\s+127\.0\.0\.1/32\s+scram-sha-256', 'host    all             all             127.0.0.1/32            trust'
$content = $content -replace 'host\s+all\s+all\s+::1/128\s+scram-sha-256', 'host    all             all             ::1/128                 trust'
Set-Content -Path $hba -Value $content -Encoding ascii

& "$pgBin\pg_ctl.exe" reload -D $pgData | Out-Null
Start-Sleep -Seconds 1

& "$pgBin\psql.exe" -U postgres -h 127.0.0.1 -d postgres -c "ALTER USER postgres PASSWORD '$nuevaClave';"
& "$pgBin\psql.exe" -U postgres -h 127.0.0.1 -d postgres -c @"
DO `$`$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'carniceria') THEN
    CREATE ROLE carniceria LOGIN PASSWORD 'carniceria';
  ELSE
    ALTER ROLE carniceria WITH LOGIN PASSWORD 'carniceria';
  END IF;
END
`$`$;
"@

$dbExists = (& "$pgBin\psql.exe" -U postgres -h 127.0.0.1 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='carniceria'").Trim()
if (-not $dbExists) {
  & "$pgBin\psql.exe" -U postgres -h 127.0.0.1 -d postgres -c "CREATE DATABASE carniceria OWNER carniceria;"
}

Copy-Item $backup $hba -Force
& "$pgBin\pg_ctl.exe" reload -D $pgData | Out-Null

Write-Host ""
Write-Host "Listo."
Write-Host "  Usuario postgres  clave: $nuevaClave"
Write-Host "  Usuario carniceria clave: carniceria"
Write-Host "  Base: carniceria"
Write-Host "DATABASE_URL=postgres://carniceria:carniceria@localhost:5432/carniceria?sslmode=disable"
