$ErrorActionPreference = "Continue"
for ($i = 0; $i -lt 40; $i++) {
  try {
    $r = Invoke-WebRequest -Uri http://127.0.0.1:4021/health -UseBasicParsing -TimeoutSec 3
    Write-Output "HEALTH_OK $($r.StatusCode) $($r.Content)"
    exit 0
  } catch {
    Start-Sleep -Seconds 3
  }
}
Write-Output "HEALTH_TIMEOUT"
exit 1
