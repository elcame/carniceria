$ErrorActionPreference = 'Stop'
$log = 'D:\gocache\hosting.log'
New-Item -ItemType Directory -Force -Path D:\gocache | Out-Null
function Log($m) {
    $linea = "$(Get-Date -Format 'HH:mm:ss') $m"
    Add-Content -Path $log -Value $linea
    Write-Host $linea
}
"" | Set-Content -Path $log
Log 'compilando frontend'
Set-Location 'C:\Users\pc\carniceria\frontend'
npm run build
$index = 'C:\Users\pc\carniceria\frontend\dist\frontend\browser\index.html'
if (-not (Test-Path $index)) { throw "no esta $index" }
Log 'publicando hosting'
Set-Location 'C:\Users\pc\carniceria'
npx -y firebase-tools@latest deploy --only hosting --project dianeto-carniceria --non-interactive
Log 'hosting listo'
