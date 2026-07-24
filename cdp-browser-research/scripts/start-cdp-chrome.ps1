param(
  [int]$Port = 9223,
  [string]$ProfileName = "research",
  [string]$ProfileDir = "",
  [string]$StartUrl = "about:blank"
)

$ErrorActionPreference = "Stop"

$chromePath = "C:\Program Files\Google\Chrome\Application\chrome.exe"
if (-not (Test-Path -LiteralPath $chromePath)) {
  throw "Google Chrome was not found at $chromePath"
}

if ([string]::IsNullOrWhiteSpace($ProfileDir)) {
  $safeProfileName = $ProfileName -replace '[^a-zA-Z0-9._-]', '-'
  $ProfileDir = Join-Path $env:LOCALAPPDATA "OpenAI\CodexChromeProfiles\$safeProfileName"
}

New-Item -ItemType Directory -Force -Path $ProfileDir | Out-Null

$arguments = @(
  "--remote-debugging-address=127.0.0.1",
  "--remote-debugging-port=$Port",
  "--user-data-dir=$ProfileDir",
  "--no-first-run",
  "--no-default-browser-check",
  "--new-window",
  $StartUrl
)

Start-Process -FilePath $chromePath -ArgumentList $arguments

Write-Host "Opened a dedicated Chrome CDP profile."
Write-Host "Profile: $ProfileDir"
Write-Host "CDP: http://127.0.0.1:$Port"
Write-Host "Keep this Chrome window open while the browser research task runs."
