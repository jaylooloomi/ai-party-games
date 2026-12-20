# Start/restart the LAN game. Only stop a verified instance launched by this script.
[CmdletBinding()]
param(
    [switch]$NoImages,
    [switch]$WarmScenes,
    [switch]$Stop
)
$ErrorActionPreference = 'Stop'
if ($WarmScenes -and ($NoImages -or $Stop)) { throw 'Use -WarmScenes only when starting with images enabled.' }
$here = Split-Path -Parent $PSScriptRoot
$pidFile = Join-Path $here 'live.pid'
$entry = Join-Path $here 'server.js'
$logs = Join-Path $here 'logs'
$arguments = '"' + $entry + '" --ai-party-live'

function Get-LivePortOwners {
    # A failed query must not be mistaken for an unused port.
    Get-NetTCPConnection -State Listen -ErrorAction Stop |
        Where-Object { $_.LocalPort -eq 3100 } |
        Select-Object -ExpandProperty OwningProcess -Unique
}

function Get-VerifiedLiveProcess {
    $owners = @(Get-LivePortOwners)
    if (!$owners.Count) { return }
    $record = if (Test-Path -LiteralPath $pidFile) { (Get-Content -Raw -LiteralPath $pidFile).Trim() }
    if ($owners.Count -ne 1 -or $record -ne [string]$owners[0]) {
        throw 'Port 3100 is occupied and live.pid does not match. No process stopped.'
    }
    $process = Get-Process -Id $owners[0]
    # Keep the handle open through the identity check and shutdown, even if the PID is reused.
    $null = $process.Handle
    $info = Get-CimInstance Win32_Process -Filter "ProcessId=$($process.Id)"
    $pattern = '^(?:"[^"]+"|\S+)\s+' + [regex]::Escape($arguments) + '\s*$'
    if ($process.HasExited -or $info.Name -ne 'node.exe' -or $info.CommandLine -notmatch $pattern) {
        throw 'Port 3100 is not a verified live instance from this checkout. No process stopped.'
    }
    return $process
}

$old = Get-VerifiedLiveProcess
if (!$Stop) {
    # Resolve the runtime behind Volta / other shims, so the launched PID owns the port.
    $node = & node -p 'process.execPath'
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $node -PathType Leaf)) { throw 'Node.js unavailable.' }
    if (!$NoImages) {
        & $node (Join-Path $PSScriptRoot 'check-agy.js')
        if ($LASTEXITCODE -ne 0) { throw 'Antigravity check failed. Use -NoImages to play without image generation.' }
    }
}
if ($old) {
    if (!$old.HasExited) {
        Stop-Process -InputObject $old -Force
        if (!$old.WaitForExit(5000)) { throw 'Previous server did not stop.' }
    }
    Write-Output "stopped pid $($old.Id)"
}
if (@(Get-LivePortOwners).Count) { throw 'Port 3100 is still in use. Aborting.' }
if (Test-Path -LiteralPath $pidFile) { Remove-Item -LiteralPath $pidFile }
if ($Stop) { return }

New-Item -ItemType Directory -Force $logs | Out-Null
$env:PORT = '3100'
$env:PC_IMAGE_PROVIDER = if ($NoImages) { 'off' } else { 'agy' }
$env:PC_AGY_WARM_SCENES = if ($WarmScenes) { '1' } else { '0' }
$env:PC_AGY_CONCURRENCY = '2'
$env:NODE_ENV = 'production'
$p = Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $here `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $logs 'server.out.log') -RedirectStandardError (Join-Path $logs 'server.err.log')
$deadline = [DateTime]::UtcNow.AddSeconds(15)
while (!$p.HasExited -and [DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 250
    $owners = @(Get-LivePortOwners)
    if ($owners.Count -eq 1 -and $owners[0] -eq $p.Id -and !$p.HasExited) {
        Set-Content -LiteralPath $pidFile -Value $p.Id -Encoding Ascii
        Write-Output "started pid $($p.Id) on port 3100"
        return
    }
}
if (!$p.HasExited) { Stop-Process -InputObject $p -Force }
throw 'The new server did not take port 3100. Check logs/server.err.log.'
