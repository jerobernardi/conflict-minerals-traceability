#!/usr/bin/env bash
# teardown.sh — Electronics Supply Chain Traceability Platform
# Stops the Anvil and Next.js processes that setup.sh started, and only those.
# Run from the project root.

RUN_DIR="$PWD/.run"

ok()   { echo "  [OK] $1"; }
warn() { echo "  [WARN] $1"; }

# stop <label> <pid file> <text expected in the command line>
stop() {
  local pid
  pid=$(cat "$2" 2>/dev/null)

  # The command check avoids killing an unrelated process that reused the PID.
  if [ -n "$pid" ] && ps -p "$pid" -o command= 2>/dev/null | grep -q "$3"; then
    kill "$pid" && ok "$1 stopped (PID $pid)"
  else
    warn "$1 was not started by setup.sh, or has already stopped"
  fi
  rm -f "$2"
}

echo ""
echo "=== Teardown ==="
stop "Anvil"   "$RUN_DIR/anvil.pid"  "anvil"
stop "Next.js" "$RUN_DIR/nextjs.pid" "next"
echo ""
