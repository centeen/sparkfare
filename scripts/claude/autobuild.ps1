# Unattended Addendum T build: one Claude Code session per package, stop on the first non-merge.
$ErrorActionPreference = 'Stop'
$packages = @('T1.7', 'T1.8', 'T1.9', 'T1.10', 'T1.11')
$model = 'claude-sonnet-5-5'
$logDir = '.claude/autobuild-logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
foreach ($p in $packages) {
  if (Test-Path '.claude/STOP') { Write-Host 'STOP file found; exiting.'; exit 0 }
  $stamp = Get-Date -Format 'yyyyMMdd-HHmm'
  $log = Join-Path $logDir "$($p)-$stamp.json"
  Write-Host "=== $p started $(Get-Date -Format 'HH:mm') ==="
  claude -p "/build-t-package $p" --model $model --permission-mode bypassPermissions `
    --permission-prompts none --output-format json --max-budget-usd 40 | Out-File -Encoding utf8 $log
  $result = (Get-Content $log -Raw | ConvertFrom-Json).result
  $last = ($result -split "`n" | Where-Object { $_ -match '^STATUS:' } | Select-Object -Last 1)
  Write-Host "=== $p -> $last ==="
  if ($last -notmatch "^STATUS: MERGED $([regex]::Escape($p)) ") { Write-Host 'Chain stopped. Read the log and the owner-decision issue.'; exit 1 }
}
Write-Host 'T1.7 to T1.11 merged. Gate B issue should be open; the chain ends here.'
