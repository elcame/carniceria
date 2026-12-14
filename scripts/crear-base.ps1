param(
  [Parameter(Mandatory = $true)]
  [string]$PostgresPassword,
  [string]$PostgresUser = "postgres",
  [string]$HostName = "localhost",
  [int]$Port = 5432
)

$ErrorActionPreference = "Stop"
$psql = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
if (-not (Test-Path $psql)) {
  throw "No se encontró psql en $psql"
}

$env:PGPASSWORD = $PostgresPassword

& $psql -U $PostgresUser -h $HostName -p $Port -c "SELECT 1" | Out-Null

& $psql -U $PostgresUser -h $HostName -p $Port -c @"
DO `$`$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'carniceria') THEN
    CREATE ROLE carniceria LOGIN PASSWORD 'carniceria';
  END IF;
END
`$`$;
"@

$dbExists = & $psql -U $PostgresUser -h $HostName -p $Port -tAc "SELECT 1 FROM pg_database WHERE datname='carniceria'"
if (-not $dbExists) {
  & $psql -U $PostgresUser -h $HostName -p $Port -c "CREATE DATABASE carniceria OWNER carniceria"
}

Write-Host "Base carniceria lista. DATABASE_URL=postgres://carniceria:carniceria@localhost:5432/carniceria?sslmode=disable"
