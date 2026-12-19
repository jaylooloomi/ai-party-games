$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=Join-Path ([IO.Path]::GetTempPath()) ('pc-reader-'+[guid]::NewGuid())
$brain=Join-Path $root 'fixture-brain'
$start=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()-1000
$id=[guid]::NewGuid().ToString()
$dir=Join-Path $brain $id
[void](New-Item -ItemType Directory -Path $dir)
Push-Location $root
try {
  function Read-TestArtifact([string]$value){
    & "$PSScriptRoot/Read-AgyArtifact.ps1" -ConversationId $value -StartedMs $start -Destination (Join-Path $root ([guid]::NewGuid().ToString())) -SelfTest
  }
  function Assert-Rejection($value,$reason){
    try {Read-TestArtifact $value;throw 'accepted unexpected artifact'}catch{if($_.Exception.Message -notmatch $reason){throw}}
    Write-Output "pass $reason"
  }
  Assert-Rejection '../escape' 'invalid-id'
  Assert-Rejection ([guid]::NewGuid()) 'unsafe-path'
  Assert-Rejection $id 'artifact-count'
  $f=Join-Path $dir 'pic.png'
  $img=[Drawing.Bitmap]::new(128,128)
  $img.Save($f,[Drawing.Imaging.ImageFormat]::Png)
  $img.Dispose()
  foreach ($name in '.system_generated','.user_uploaded','scratch'){[void](New-Item -ItemType Directory -Path (Join-Path $dir $name))}
  Set-Content -LiteralPath (Join-Path $dir '.system_generated/info.json') -Value '{}'
  $ok=Read-TestArtifact $id | ConvertFrom-Json
  if($ok.width -ne 128 -or $ok.sha256 -ne (Get-FileHash $f).Hash){throw 'bad decode'}
  'pass decode'
  [IO.File]::SetLastWriteTimeUtc($f,[datetime]::UtcNow.AddHours(-2))
  Assert-Rejection $id 'unsafe-artifact'
  Copy-Item $f (Join-Path $dir 'second.png')
  Assert-Rejection $id 'artifact-count'
  Copy-Item $f (Join-Path $dir 'scratch/extra.png')
  Assert-Rejection $id 'unexpected-content'
  $link=[guid]::NewGuid().ToString()
  [void](New-Item -ItemType Junction -Path (Join-Path $brain $link) -Target $dir)
  Assert-Rejection $link 'unsafe-path'
} finally {Pop-Location}
