$ErrorActionPreference = "Continue"
# Find process listening on 4021
$conns = Get-NetTCPConnection -State Listen -LocalPort 4021 -ErrorAction SilentlyContinue
if ($conns) {
  $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($p in $pids) {
    Write-Output "Stopping flow-runtime PID $p"
    Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
  }
}
Start-Sleep -Seconds 3
# Confirm free
$still = Get-NetTCPConnection -State Listen -LocalPort 4021 -ErrorAction SilentlyContinue
if ($still) { Write-Output "PORT 4021 STILL IN USE"; exit 1 }
Write-Output "PORT 4021 FREE"
# Check psql
$psql = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psql) {
  $cand = Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter psql.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cand) { Write-Output "PSQL_FOUND $($cand.FullName)" } else { Write-Output "PSQL_NOT_FOUND" }
} else {
  Write-Output "PSQL_OK $($psql.Source)"
}
