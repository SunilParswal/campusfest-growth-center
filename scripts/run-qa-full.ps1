$ErrorActionPreference = "Stop"
Set-Location "C:\Users\sunil\.gemini\antigravity\scratch\campusfest-growth-center"
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:QA_BASE_URL = "http://127.0.0.1:3015"

function Wait-Server($url) {
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $r = Invoke-WebRequest -Uri "$url/api/analytics" -UseBasicParsing -TimeoutSec 2
      if ($r.StatusCode -eq 200) { return $true }
    } catch {}
    Start-Sleep -Milliseconds 500
  }
  throw "Server did not become ready at $url"
}

$p = Start-Process -FilePath "node" -ArgumentList "node_modules/next/dist/bin/next", "start", "-p", "3015", "-H", "127.0.0.1" -PassThru -NoNewWindow
try {
  Wait-Server "http://127.0.0.1:3015" | Out-Null
  Write-Host "Server ready on 3015. Running QA suite..."
  node scripts/qa-test.mjs
  if ($LASTEXITCODE -ne 0) { throw "QA script failed with exit code $LASTEXITCODE" }

  # Verify HTML page renders without runtime errors
  $page = Invoke-WebRequest -Uri "http://127.0.0.1:3015/" -UseBasicParsing
  Write-Host "GET / HTTP $($page.StatusCode), bytes=$($page.Content.Length)"

  # Verify SQLite persistence across server restart
  $createBody = '{"title":"Restart Persistence Check","campaign_id":"C04","owner_id":"T03","priority":"low","deadline":"2026-12-20"}'
  Invoke-RestMethod -Uri "http://127.0.0.1:3015/api/tasks" -Method Post -ContentType "application/json" -Body $createBody | Out-Null
} finally {
  if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force }
}

# Restart server and verify task persisted in SQLite, then reset cleanly
$p2 = Start-Process -FilePath "node" -ArgumentList "node_modules/next/dist/bin/next", "start", "-p", "3015", "-H", "127.0.0.1" -PassThru -NoNewWindow
try {
  Wait-Server "http://127.0.0.1:3015" | Out-Null
  $tasksAfter = Invoke-RestMethod -Uri "http://127.0.0.1:3015/api/tasks"
  $found = $tasksAfter.tasks | Where-Object { $_.title -eq "Restart Persistence Check" }
  if (-not $found) { throw "Persistence across restart FAILED!" }
  Write-Host "PASS | SQLite Persistence Across Server Restart — found $($found.task_id)"
  Invoke-RestMethod -Uri "http://127.0.0.1:3015/api/reset" -Method Post -ContentType "application/json" -Body '{"preserveChats":false}' | Out-Null
  Write-Host "PASS | Clean baseline restored after restart test"
} finally {
  if ($p2 -and -not $p2.HasExited) { Stop-Process -Id $p2.Id -Force }
}
