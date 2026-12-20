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
# A launcher shim's pid is not the server's, so record whichever node ends up owning the port.
$serverPid = $null
for ($i = 0; $i -lt 40 -and -not $serverPid; $i++) {
    Start-Sleep -Milliseconds 250
    $serverPid = @(Get-NetTCPConnection -State Listen -LocalPort 3100 -ErrorAction SilentlyContinue |
        Where-Object { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName -eq 'node' } |
        Select-Object -ExpandProperty OwningProcess -Unique) | Select-Object -First 1
}
if (-not $serverPid) {
    $serverPid = $p.Id
    Write-Warning "port 3100 not listening after 10s; recording launcher pid $serverPid (see $logs)"
}
$serverPid | Set-Content $pidFile
"started pid $serverPid on port 3100"
