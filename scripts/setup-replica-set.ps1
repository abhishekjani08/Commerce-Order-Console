# Converts the local MongoDB Windows service into a single-node replica set (rs0).
# Run from an elevated (Administrator) PowerShell:
#   powershell -ExecutionPolicy Bypass -File .\scripts\setup-replica-set.ps1
# Afterwards run:  npm run db:init-rs   (initiates the replica set; idempotent)

$ErrorActionPreference = 'Stop'
$svc = Get-CimInstance Win32_Service -Filter "Name='MongoDB'"
if (-not $svc) { throw "MongoDB service not found." }
if ($svc.PathName -notmatch '--config\s+"([^"]+)"') { throw "Could not locate mongod.cfg from service path: $($svc.PathName)" }
$cfg = $Matches[1]
Write-Host "Config: $cfg"

$content = Get-Content $cfg -Raw
if ($content -match '(?m)^replication:') {
  Write-Host "Replication already configured - no change."
} else {
  Copy-Item $cfg "$cfg.bak" -Force
  if ($content -match '(?m)^#replication:') {
    $content = $content -replace '(?m)^#replication:.*$', "replication:`r`n  replSetName: rs0"
  } else {
    $content += "`r`nreplication:`r`n  replSetName: rs0`r`n"
  }
  Set-Content -Path $cfg -Value $content -Encoding ascii
  Write-Host "Added replication.replSetName=rs0 (backup at $cfg.bak)"
}

Restart-Service MongoDB
Write-Host "MongoDB service restarted."
