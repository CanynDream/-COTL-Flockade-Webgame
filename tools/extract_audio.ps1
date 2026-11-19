param(
  [string]$StreamingAssets = "..\Cult Of The Lamb_Data\StreamingAssets"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
if (-not [System.IO.Path]::IsPathRooted($StreamingAssets)) {
  $StreamingAssets = Join-Path $projectRoot $StreamingAssets
}
$vgmstream = Join-Path $PSScriptRoot "COTLSoundExtract\vgmstream-win\test.exe"
$rawDir = Join-Path $PSScriptRoot "audio-raw"
$sfxDir = Join-Path $projectRoot "public\assets\audio\sfx"
$musicDir = Join-Path $projectRoot "public\assets\audio\music"

if (-not (Test-Path -LiteralPath $vgmstream)) {
  throw "VGMStream CLI not found: $vgmstream"
}

New-Item -ItemType Directory -Force -Path $rawDir, $sfxDir, $musicDir | Out-Null

& $vgmstream -o (Join-Path $rawDir "?n.wav") -S 0 (Join-Path $StreamingAssets "DLC1_Flockade.assets.bank")
& $vgmstream -o (Join-Path $rawDir "?n.wav") -S 0 (Join-Path $StreamingAssets "DLC1_Flockade.streams.bank")

Get-ChildItem -LiteralPath $rawDir -File -Filter "sfx_ui_flockade_minigame_*.wav" |
  Copy-Item -Destination $sfxDir -Force

Copy-Item -LiteralPath (Join-Path $rawDir "Open Menu.wav") -Destination (Join-Path $sfxDir "sfx_ui_open_menu.wav") -Force
Copy-Item -LiteralPath (Join-Path $rawDir "WIN.wav") -Destination (Join-Path $sfxDir "sting_win.wav") -Force
Copy-Item -LiteralPath (Join-Path $rawDir "LOSE.wav") -Destination (Join-Path $sfxDir "sting_lose.wav") -Force
Copy-Item -LiteralPath (Join-Path $rawDir "DRAW.wav") -Destination (Join-Path $sfxDir "sting_draw.wav") -Force
Copy-Item -LiteralPath (Join-Path $rawDir "Flockade excited 2.wav") -Destination (Join-Path $musicDir "flockade-excited.wav") -Force
Copy-Item -LiteralPath (Join-Path $rawDir "Flockade Epic 2.wav") -Destination (Join-Path $musicDir "flockade-epic.wav") -Force

Write-Host "Extracted original Flockade audio into public\assets\audio." -ForegroundColor Green
