param(
  [int]$Port = 3000
)

$addresses = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
  Where-Object {
    $_.OperationalStatus -eq [System.Net.NetworkInformation.OperationalStatus]::Up -and
    $_.NetworkInterfaceType -notin @(
      [System.Net.NetworkInformation.NetworkInterfaceType]::Loopback,
      [System.Net.NetworkInformation.NetworkInterfaceType]::Tunnel
    )
  } |
  ForEach-Object {
    $_.GetIPProperties().UnicastAddresses |
      Where-Object {
        $_.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and
        -not [System.Net.IPAddress]::IsLoopback($_.Address) -and
        $_.Address.ToString() -notlike "169.254.*"
      } |
      ForEach-Object {
        [pscustomobject]@{
          Interface = $_.Address.ToString()
          Address = $_.Address
        }
      }
  }

if (-not $addresses) {
  Write-Host "No active LAN IPv4 address was found." -ForegroundColor Red
  exit 1
}

$failed = $false
foreach ($entry in $addresses) {
  $url = "http://$($entry.Address):$Port/api/health"
  try {
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 4
    $watch.Stop()
    Write-Host "PASS $url -> $($response.StatusCode) in $($watch.ElapsedMilliseconds) ms" -ForegroundColor Green
  }
  catch {
    $failed = $true
    Write-Host "FAIL $url -> $($_.Exception.Message)" -ForegroundColor Red
  }
}

Write-Host ""
Write-Host "Use one of these URLs from the second laptop:" -ForegroundColor Yellow
foreach ($entry in $addresses) {
  Write-Host "  http://$($entry.Address):$Port"
}

Write-Host ""
Write-Host "If this host passes but the second laptop times out:"
Write-Host "  1. Run tools\enable_lan_firewall.ps1 as administrator."
Write-Host "  2. Confirm both laptops have the same first three IPv4 octets."
Write-Host "  3. Disable router AP/client isolation or use a phone hotspot."

if ($failed) {
  exit 1
}
