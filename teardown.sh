#!/usr/bin/env bash
# teardown.sh — Electronics Supply Chain Traceability Platform
# Stops Anvil and the Next.js dev server.
# Run from the project root.

log()  { echo "  $1"; }
ok()   { echo "  [OK] $1"; }
warn() { echo "  [WARN] $1"; }

echo ""
echo "=== Teardown ==="

# ─────────────────────────────────────────────────────────────────────────────
# 1. Stop Anvil
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Anvil ==="

ANVIL_PIDS=$(pgrep -x anvil 2>/dev/null || true)

if [ -n "$ANVIL_PIDS" ]; then
  echo "$ANVIL_PIDS" | xargs kill 2>/dev/null || true
  ok "Anvil stopped (PID(s): $ANVIL_PIDS)"
else
  warn "Anvil was not running"
fi

# ─────────────────────────────────────────────────────────────────────────────
# 2. Stop Next.js dev server (next dev / npm run dev)
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Next.js dev server ==="

NEXT_PIDS=$(pgrep -f "next dev\|next-server" 2>/dev/null || true)

if [ -n "$NEXT_PIDS" ]; then
  echo "$NEXT_PIDS" | xargs kill 2>/dev/null || true
  ok "Next.js stopped (PID(s): $NEXT_PIDS)"
else
  warn "Next.js dev server was not running"
fi

echo ""
echo "=== Done ==="
echo ""
