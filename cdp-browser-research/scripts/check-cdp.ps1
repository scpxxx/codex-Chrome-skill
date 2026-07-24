param(
  [int]$Port = 9223
)

$ErrorActionPreference = "Stop"

$endpoint = "http://127.0.0.1:$Port/json/version"

try {
  $status = Invoke-RestMethod -Uri $endpoint -TimeoutSec 3
} catch {
  Write-Host "CDP is not reachable at http://127.0.0.1:$Port"
  Write-Host "Start the dedicated Chrome window first, then run this check again."
  exit 1
}

Write-Host "CDP is reachable."
Write-Host "Browser: $($status.Browser)"
Write-Host "Protocol: $($status.'Protocol-Version')"
Write-Host "WebSocket debugger URL:"
Write-Host $status.webSocketDebuggerUrl
