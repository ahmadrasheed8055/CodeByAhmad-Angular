# Puts FitJoin on the internet from this laptop, free, through Cloudflare Tunnel.
#   powershell -ExecutionPolicy Bypass -File start-public.ps1          https://fitjoin.fancyts.online
#   powershell -ExecutionPolicy Bypass -File start-public.ps1 -Quick   backup: a new random link each time
# Keep every window open: the site is online only while they run.
param([switch]$Quick)

$address = 'https://fitjoin.fancyts.online'
$tunnelConfig = Join-Path $env:USERPROFILE '.cloudflared\fitjoin.yml'
$site = $PSScriptRoot
$api = 'C:\Ahmad Side\CodeByAhmad-Asp.Net-Core-MVC\WebAPIs\FitMind-API\FitMind-API'
$ai = 'C:\Ahmad Side\FitJoin-AI-Engine'
$log = Join-Path $env:TEMP 'fitjoin-tunnel.log'

$cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cloudflared) { $cloudflared = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
if (-not (Test-Path $cloudflared)) { Write-Host 'cloudflared is not installed. Run: winget install Cloudflare.cloudflared' -ForegroundColor Red; exit 1 }

foreach ($port in 4000, 5177) {
  if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "Port $port is in use. Close the window that runs it (the API or an earlier start), then try again." -ForegroundColor Red
    exit 1
  }
}

Write-Host '[1/4] Building the site...' -ForegroundColor Yellow
Push-Location $site
npx ng build
$built = $LASTEXITCODE
Pop-Location
if ($built -ne 0) { Write-Host 'The build failed.' -ForegroundColor Red; exit 1 }

Write-Host '[2/4] Opening the tunnel...' -ForegroundColor Yellow
if ($Quick) {
  if (Test-Path $log) { Remove-Item $log }
  Start-Process $cloudflared -ArgumentList 'tunnel', '--url', 'http://localhost:4000', '--logfile', "`"$log`""
  $url = $null
  for ($i = 0; $i -lt 40 -and -not $url; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $log) {
      $hit = Select-String -Path $log -Pattern 'https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com' | Select-Object -First 1
      if ($hit) { $url = $hit.Matches[0].Value }
    }
  }
  if (-not $url) { Write-Host "No link from Cloudflare. Check the internet connection and $log" -ForegroundColor Red; exit 1 }
} else {
  if (-not (Test-Path $tunnelConfig)) { Write-Host "$tunnelConfig is missing. Use -Quick instead." -ForegroundColor Red; exit 1 }
  $url = $address
  Start-Process $cloudflared -ArgumentList 'tunnel', '--config', "`"$tunnelConfig`"", 'run', 'fitjoin'
}

Write-Host '[3/4] Starting the AI engine and the API...' -ForegroundColor Yellow
if (-not (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)) {
  Start-Process powershell -WorkingDirectory $ai -ArgumentList '-NoExit', '-Command', 'python app.py'
}
# The key in appsettings.json is in the code repository, so logins on the public site are
# signed with a fresh one. Everybody signs in again after a restart.
$bytes = New-Object byte[] 48
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:Jwt__Key = [Convert]::ToBase64String($bytes)
$env:PublicSiteUrl = $url
Start-Process powershell -WorkingDirectory $api -ArgumentList '-NoExit', '-Command', 'dotnet run --launch-profile http'
Remove-Item Env:Jwt__Key, Env:PublicSiteUrl

Write-Host '[4/4] Starting the site...' -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory $site -ArgumentList '-NoExit', '-Command', 'node serve-public.mjs'

for ($i = 0; $i -lt 90; $i++) {
  try { Invoke-WebRequest 'http://localhost:4000/api/categories' -UseBasicParsing -TimeoutSec 3 | Out-Null; break } catch { Start-Sleep -Seconds 1 }
}
# Cloudflare can need several minutes before a new link opens. Its own DNS is asked, because
# opening the link too early makes this network remember "not found" for a while.
Write-Host 'Waiting until the link opens (up to 10 minutes)...' -ForegroundColor Yellow
$name = ([Uri]$url).Host
$live = $false
for ($i = 0; $i -lt 60 -and -not $live; $i++) {
  try {
    $answer = Invoke-RestMethod "https://cloudflare-dns.com/dns-query?name=$name&type=A" -Headers @{ accept = 'application/dns-json' } -TimeoutSec 5
    $live = $answer.Status -eq 0
  } catch { }
  if (-not $live) { Start-Sleep -Seconds 10 }
}
if (-not $live) { Write-Host "The link does not open yet. Keep the windows open and try it again soon: $url" -ForegroundColor Red; exit 1 }

Set-Clipboard $url
Write-Host "`nFitJoin is online (link copied):" -ForegroundColor Green
Write-Host "  $url`n" -ForegroundColor Cyan
