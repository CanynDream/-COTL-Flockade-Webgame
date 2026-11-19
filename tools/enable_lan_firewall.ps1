param(
  [int]$Port = 3000
)

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
  Write-Host "Requesting administrator permission..." -ForegroundColor Yellow
  Start-Process powershell.exe -Verb RunAs -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-File", "`"$PSCommandPath`"",
    "-Port", "$Port"
  )
  exit
}

$nodePath = (Get-Command node -ErrorAction Stop).Source
$displayName = "Flockade Webgame (Node.js $nodePath TCP $Port)"

Get-NetFirewallRule -DisplayName "Flockade Webgame*" -ErrorAction SilentlyContinue |
  Remove-NetFirewallRule

New-NetFirewallRule `
  -DisplayName $displayName `
  -Direction Inbound `
  -Action Allow `
  -Program $nodePath `
  -Protocol TCP `
  -LocalPort $Port `
  -Profile Private,Public | Out-Null

Write-Host "Firewall rule created for $nodePath on TCP $Port." -ForegroundColor Green
Write-Host "Run tools\check_lan.ps1 after starting the server."
