$Project = "C:\Users\Diyam\Projects\PyCharmMiscProject_Clean\Basir_Final_UNIFIED_20261209"
$PidFile = Join-Path $Project ".basir-run\server.pid"

if (!(Test-Path $PidFile)) {
    Write-Host "No BASIR launcher PID was found. Nothing stopped."
    exit 0
}

$id = [int](Get-Content $PidFile -Raw).Trim()
$proc = Get-CimInstance Win32_Process -Filter "ProcessId = $id" -ErrorAction SilentlyContinue

if (!$proc) {
    Remove-Item $PidFile -Force
    Write-Host "BASIR process is already stopped."
    exit 0
}

if ($proc.CommandLine -notlike "*scripts/preview.py*" -or
    $proc.ExecutablePath -notlike "*python.exe*") {
    throw "PID verification failed. Refusing to stop an unrelated process."
}

Stop-Process -Id $id
Remove-Item $PidFile -Force
Write-Host "BASIR server stopped."