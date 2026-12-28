$ErrorActionPreference = 'Stop'
$log = 'D:\gocache\despliegue.log'
New-Item -ItemType Directory -Force -Path D:\gocache | Out-Null
"" | Set-Content -Path $log
function Log($m) {
    $linea = "$(Get-Date -Format 'HH:mm:ss') $m"
    Add-Content -Path $log -Value $linea
    Write-Host $linea
}

$proyecto = 'dianeto-carniceria'
$region = 'southamerica-east1'
$servicio = 'carniceria-api'
$instancia = 'carniceria-pg'
$raiz = 'C:\Users\pc\carniceria'

Set-Location $raiz
Log "proyecto $proyecto"
gcloud config set project $proyecto | Out-Null

$bill = gcloud billing projects describe $proyecto --format='value(billingAccountName)'
if (-not $bill) {
    foreach ($cuenta in @('010DD3-10C81F-71D3D3', '01BC90-7AD0C9-603F94')) {
        Log "enlazando facturacion $cuenta"
        gcloud billing projects link $proyecto --billing-account=$cuenta
        if ($LASTEXITCODE -eq 0) { break }
    }
}
$bill = gcloud billing projects describe $proyecto --format='value(billingAccountName)'
Log "facturacion $bill"
if (-not $bill) { throw 'el proyecto no tiene facturacion' }

Log 'activando APIs'
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com sqladmin.googleapis.com --project $proyecto

$ya = $false
gcloud sql instances describe $instancia --project $proyecto 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { $ya = $true }
if (-not $ya) {
    Log 'creando Cloud SQL'
    gcloud sql instances create $instancia `
        --database-version=POSTGRES_16 `
        --tier=db-f1-micro `
        --region=$region `
        --storage-size=10GB `
        --storage-type=SSD `
        --availability-type=zonal `
        --project=$proyecto `
        --quiet
}

$dbs = gcloud sql databases list --instance=$instancia --project=$proyecto --format='value(name)'
if ($dbs -notcontains 'carniceria') {
    Log 'creando base carniceria'
    gcloud sql databases create carniceria --instance=$instancia --project=$proyecto --quiet
}

$passFile = 'D:\gocache\dianeto-db.txt'
if (Test-Path $passFile) {
    $pass = (Get-Content $passFile -Raw).Trim()
} else {
    $bytes = New-Object byte[] 18
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pass = ([Convert]::ToBase64String($bytes) -replace '[^a-zA-Z0-9]', 'x').Substring(0, 20)
    Set-Content -Path $passFile -Value $pass
}
$usuarios = gcloud sql users list --instance=$instancia --project=$proyecto --format='value(name)'
if ($usuarios -contains 'carniceria') {
    gcloud sql users set-password carniceria --instance=$instancia --project=$proyecto --password=$pass --quiet
} else {
    gcloud sql users create carniceria --instance=$instancia --project=$proyecto --password=$pass --quiet
}
Log 'usuario de base listo'

$secretFile = 'D:\gocache\dianeto-sesion.txt'
if (Test-Path $secretFile) {
    $secreto = (Get-Content $secretFile -Raw).Trim()
} else {
    $sb = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($sb)
    $secreto = [Convert]::ToBase64String($sb)
    Set-Content -Path $secretFile -Value $secreto
}

$socket = "/cloudsql/${proyecto}:${region}:${instancia}"
$socketEnc = [uri]::EscapeDataString($socket)
$dbUrl = "postgres://carniceria:${pass}@/carniceria?host=${socketEnc}&sslmode=disable"
$envYaml = 'D:\gocache\dianeto-run.yaml'
@"
DATABASE_URL: "$dbUrl"
SESSION_SECRET: "$secreto"
STATIC_DIR: "/no-frontend"
"@ | Set-Content -Path $envYaml -Encoding ascii

$numero = gcloud projects describe $proyecto --format='value(projectNumber)'
$sa = "$numero-compute@developer.gserviceaccount.com"
Log "permiso cloudsql para $sa"
gcloud projects add-iam-policy-binding $proyecto --member="serviceAccount:$sa" --role="roles/cloudsql.client" --quiet | Out-Null

Log 'desplegando Cloud Run'
gcloud run deploy $servicio `
    --source $raiz `
    --region $region `
    --project $proyecto `
    --allow-unauthenticated `
    --max-instances=1 `
    --memory=512Mi `
    --timeout=300 `
    --add-cloudsql-instances="${proyecto}:${region}:${instancia}" `
    --env-vars-file=$envYaml `
    --quiet

Log 'compilando frontend'
Set-Location "$raiz\frontend"
npm run build
if (-not (Test-Path "$raiz\frontend\dist\frontend\browser\index.html")) {
    throw 'no se genero el frontend'
}

Log 'desplegando Hosting'
Set-Location $raiz
npx -y firebase-tools@latest deploy --only hosting,firestore --project $proyecto --non-interactive
Log 'listo'
gcloud run services describe $servicio --region $region --project $proyecto --format='value(status.url)'
