# Runs tests/index.html in headless Chrome or Edge and prints the report.
# The page posts its report to the dev server, which writes tests/last-run.txt.
# Needs the dev server running (tools/serve.ps1) on $Port.
param([int]$Port = 8080, [int]$TimeoutSec = 180)
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$out = Join-Path $root 'tests\last-run.txt'
$browser = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
Remove-Item $out -ErrorAction SilentlyContinue
$browserProfile = Join-Path $env:TEMP "cube-trainer-test-profile"
$p = Start-Process -FilePath $browser -PassThru -WindowStyle Hidden -ArgumentList @(
  '--headless=new', '--disable-gpu', "--user-data-dir=$browserProfile", '--remote-debugging-port=0',
  "http://localhost:$Port/tests/index.html?report=1")
$deadline = (Get-Date).AddSeconds($TimeoutSec)
while (-not (Test-Path $out) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }
Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
Get-Process | Where-Object { $_.Path -eq $browser -and $_.StartTime -ge $p.StartTime } | Stop-Process -Force -ErrorAction SilentlyContinue
if (Test-Path $out) { Get-Content $out -Encoding UTF8 } else { "TIMEOUT: no report after $TimeoutSec s" }
