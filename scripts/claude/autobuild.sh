#!/usr/bin/env bash
# Unattended Addendum T build: one Claude Code session per package, stop on the first non-merge.
set -euo pipefail
packages=(T1.7 T1.8 T1.9 T1.10 T1.11)
model=claude-sonnet-5-5
logdir=.claude/autobuild-logs
mkdir -p "$logdir"
for p in "${packages[@]}"; do
  [ -f .claude/STOP ] && { echo "STOP file found; exiting."; exit 0; }
  log="$logdir/$p-$(date +%Y%m%d-%H%M).json"
  echo "=== $p started $(date +%H:%M) ==="
  claude -p "/build-t-package $p" --model "$model" --permission-mode bypassPermissions \
    --permission-prompts none --output-format json --max-budget-usd 40 > "$log"
  last=$(jq -r '.result' "$log" | grep '^STATUS:' | tail -1 || true)
  echo "=== $p -> $last ==="
  [[ "$last" == "STATUS: MERGED $p "* ]] || { echo "Chain stopped. Read the log and the owner-decision issue."; exit 1; }
done
echo "T1.7 to T1.11 merged. Gate B issue should be open; the chain ends here."
