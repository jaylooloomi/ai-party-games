# Starts the LAN deployment of AI Party Games with Antigravity image generation.
# Re-run to restart: stops the previous instance recorded in live.pid first.
$ErrorActionPreference = 'Stop'
# Lives in tools/; the server runs from the repo root.
$here = Split-Path -Parent $PSScriptRoot
$pidFile = Join-Path $here 'live.pid'
# node may be a launcher shim (Volta) that spawns the real server, so stop whichever node owns the port.
foreach ($c in @(Get-NetTCPConnection -State Listen -LocalPort 3100 -ErrorAction SilentlyContinue)) {
    Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq 'node' } | Stop-Process -Force
}
if (Test-Path $pidFile) {
    Get-Process -Id (Get-Content $pidFile) -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq 'node' } | Stop-Process -Force
}
Start-Sleep -Milliseconds 500
$env:PORT = '3100'
$env:PC_IMAGE_PROVIDER = 'agy'
$env:PC_AGY_CONCURRENCY = '2'
$env:NODE_ENV = 'production'
$logs = Join-Path $here 'logs'
New-Item -ItemType Directory -Force $logs | Out-Null
$p = Start-Process -FilePath (Get-Command node).Source -ArgumentList 'server.js' -WorkingDirectory $here `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $logs 'server.out.log') -RedirectStandardError (Join-Path $logs 'server.err.log')
$p.Id | Set-Content $pidFile
"started pid $($p.Id) on port 3100"
