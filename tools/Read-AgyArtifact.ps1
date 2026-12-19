[CmdletBinding()]
param([Parameter(Mandatory)][string]$ConversationId,
      [Parameter(Mandatory)][long]$StartedMs,
      [Parameter(Mandatory)][string]$Destination,
      [switch]$SelfTest)
$ErrorActionPreference='Stop'
if ($ConversationId -cnotmatch '^[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}\z' -or
    [guid]$ConversationId -eq [guid]::Empty) {throw 'invalid-id'}
$start=[DateTimeOffset]::FromUnixTimeMilliseconds($StartedMs).UtcDateTime
$now=[DateTime]::UtcNow
if ($start -gt $now -or ($now-$start).TotalMinutes -gt 10) {throw 'expired'}
$root=if ($SelfTest) { Join-Path $PWD 'fixture-brain' } else { Join-Path $HOME '.gemini/antigravity-cli/brain' }
$dir=Join-Path $root $ConversationId
for ($d=[IO.DirectoryInfo]::new($dir);$null -ne $d;$d=$d.Parent) {
    if (!$d.Exists -or ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) {throw 'unsafe-path'}
}
if ([IO.Directory]::GetCreationTimeUtc($dir) -lt $start) {throw 'old-directory'}
function Assert-MetadataDirectory($path,$depth) {
    if ($depth -gt 6) {throw 'unexpected-content'}
    foreach ($child in Get-ChildItem -LiteralPath $path -Force) {
        if ($child.Attributes -band [IO.FileAttributes]::ReparsePoint -or $child.LinkType) {throw 'unsafe-path'}
        if ($child.PSIsContainer) {Assert-MetadataDirectory $child.FullName ($depth+1)}
        elseif ($child.Extension -notin '.json','.jsonl','.md','.txt','.log','.pb','.bin','.metadata') {throw 'unexpected-content'}
    }
}
function Get-ConversationResult {
    foreach ($item in Get-ChildItem -LiteralPath $dir -Force) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'unsafe-path'}
        if ($item.PSIsContainer -and $item.Name -cin '.system_generated','.user_uploaded','scratch') {
            Assert-MetadataDirectory $item.FullName 0
            continue
        }
        $item
    }
}
$files=@(Get-ConversationResult)
if ($files.Count -ne 1) {throw 'artifact-count'}
$f=$files[0]
if ($f.PSIsContainer -or ($f.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
    $f.LinkType -or $f.Extension -notin '.jpg','.jpeg','.png' -or $f.CreationTimeUtc -lt $start -or
    $f.LastWriteTimeUtc -lt $start -or $f.LastWriteTimeUtc -gt $now) {throw 'unsafe-artifact'}
$handle=[IO.File]::Open($f.FullName,'Open','Read','None')
try {
    if ($handle.Length -lt 64 -or $handle.Length -gt 3MB) {throw 'size'}
    $bytes=[byte[]]::new($handle.Length)
    $handle.ReadExactly($bytes,0,$bytes.Length)
    if (@(Get-ConversationResult).Count -ne 1) {throw 'changed'}
} finally {$handle.Dispose()}
Add-Type -AssemblyName System.Drawing
$stream=[IO.MemoryStream]::new($bytes)
try {
    $image=[Drawing.Image]::FromStream($stream,$false,$true)
    try {
        $type=if ($image.RawFormat.Guid -eq [Drawing.Imaging.ImageFormat]::Jpeg.Guid -and $f.Extension -in '.jpg','.jpeg') {'image/jpeg'}
        elseif ($image.RawFormat.Guid -eq [Drawing.Imaging.ImageFormat]::Png.Guid -and $f.Extension -eq '.png') {'image/png'}
        else {throw 'format'}
        if ($image.Width -ne $image.Height -or $image.Width -lt 64 -or $image.Width -gt 4096) {throw 'dimensions'}
        $bitmap=[Drawing.Bitmap]::new($image)
        try {
            $rect=[Drawing.Rectangle]::new(0,0,$bitmap.Width,$bitmap.Height)
            $bits=$bitmap.LockBits($rect,'ReadOnly','Format32bppArgb')
            try {
                $pixels=[byte[]]::new($bits.Stride*$bitmap.Height)
                [Runtime.InteropServices.Marshal]::Copy($bits.Scan0,$pixels,0,$pixels.Length)
            } finally {$bitmap.UnlockBits($bits)}
        } finally {$bitmap.Dispose()}
        $width=$image.Width
    } finally {$image.Dispose()}
} finally {$stream.Dispose()}
$out=[IO.File]::Open($Destination,'CreateNew','Write','None')
try {$out.Write($bytes,0,$bytes.Length)} finally {$out.Dispose()}
@{type=$type;width=$width;sha256=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
  pixels=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($pixels))} | ConvertTo-Json -Compress
