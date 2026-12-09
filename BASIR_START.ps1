$ErrorActionPreference = "Stop"

$Project = "C:\Users\Diyam\Projects\PyCharmMiscProject_Clean\Basir_Final_UNIFIED_20261209"
$Python = "C:\Users\Diyam\AppData\Local\Python\pythoncore-3.13-64\python.exe"
$RunDir = Join-Path $Project ".basir-run"
$Url = "http://127.0.0.1:8000/"

Set-Location $Project

if (!(Test-Path $Python)) {
    throw "Python executable not found: $Python"
}

New-Item -ItemType Directory -Force $RunDir | Out-Null

# Reuse a healthy existing BASIR server
try {
    $health = Invoke-RestMethod "http://127.0.0.1:8000/health" -TimeoutSec 3
    if ($health.status -eq "healthy" -and $health.model_loaded -eq $true -and $health.model -like "*Qwen2.5-VL*") {
        Start-Process $Url
        Write-Host "BASIR is already running and healthy."
        exit 0
    }
} catch {}

# Never kill an unknown process using port 8000
$listener = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if ($listener) {
    throw "Port 8000 is occupied by another or unhealthy process. No process was stopped."
}

# Verify required packages without reinstalling anything
& $Python -c "import torch, torchvision, transformers; print('Dependencies OK')"
if ($LASTEXITCODE -ne 0) {
    throw "Required Python packages are missing."
}

$env:BASIR_LOAD_MODEL = "1"
$env:BASIR_MODEL = "qwen"
$env:BASIR_QWEN_CPU = "1"
$env:BASIR_QWEN_MAX_PIXELS = "200704"
$env:BASIR_ALLOW_BLIP_FALLBACK = "0"

$env:PYTHONUNBUFFERED = "1"

$OutLog = Join-Path $RunDir "server-out.log"
$ErrLog = Join-Path $RunDir "server-error.log"
$PidFile = Join-Path $RunDir "server.pid"

Remove-Item $OutLog,$ErrLog,$PidFile -Force -ErrorAction SilentlyContinue

$server = Start-Process -FilePath $Python `
    -ArgumentList @("scripts/preview.py","--host","127.0.0.1","--port","8000") `
    -WorkingDirectory $Project `
    -RedirectStandardOutput $OutLog `
    -RedirectStandardError $ErrLog `
    -PassThru

$server.Id | Set-Content $PidFile

Write-Host "Starting BASIR and loading Qwen..."
Write-Host "This can take several minutes on CPU."

$ready = $false

for ($i = 0; $i -lt 180; $i++) {
    Start-Sleep -Seconds 5

    if ($server.HasExited) {
        Write-Host "Server stopped unexpectedly."
        Get-Content $ErrLog -Tail 40 -ErrorAction SilentlyContinue
        Get-Content $OutLog -Tail 40 -ErrorAction SilentlyContinue
        throw "BASIR failed to start. Logs are in $RunDir"
    }

    try {
        $health = Invoke-RestMethod "http://127.0.0.1:8000/health" -TimeoutSec 4
        if ($health.status -eq "healthy" -and
            $health.model_loaded -eq $true -and
            $health.model -like "*Qwen2.5-VL*") {
            $ready = $true
            break
        }
    } catch {}

    Write-Host "Waiting for Qwen... ($($i + 1)/180)"
}

if (!$ready) {
    throw "Qwen did not become healthy within 15 minutes. Check logs in $RunDir"
}

Write-Host "BASIR is healthy. Opening website..."
Start-Process $Url