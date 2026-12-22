#!/usr/bin/env bash
# setup.sh — Electronics Supply Chain Traceability Platform
# Starts Anvil, deploys the contract, and updates web/.env.local.
# Run from the project root. Stop what it started with ./teardown.sh.
#
# Optional environment variables:
#   ANVIL_PORT  Anvil port (default 8545)
#   WEB_PORT    Next.js port (default 3000)

set -e

# Public, well-known key of Anvil's default account 0. Local testing only:
# never send real funds to it.
ADMIN_PRIVATE_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
ANVIL_PORT="${ANVIL_PORT:-8545}"
WEB_PORT="${WEB_PORT:-3000}"
RPC_URL="http://localhost:$ANVIL_PORT"
RUN_DIR="$PWD/.run"   # PID files and logs, read by teardown.sh
ENV_FILE="web/.env.local"
ENV_EXAMPLE="web/.env.local.example"

mkdir -p "$RUN_DIR"

# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

log()  { echo "  $1"; }
ok()   { echo "  [OK] $1"; }
warn() { echo "  [WARN] $1"; }
fail() { echo "  [ERROR] $1"; exit 1; }

# ─────────────────────────────────────────────────────────────────────────────
# 1. Prerequisites
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Prerequisites ==="

command -v anvil  >/dev/null 2>&1 || fail "anvil not found. Install Foundry: https://getfoundry.sh"
command -v forge  >/dev/null 2>&1 || fail "forge not found. Install Foundry: https://getfoundry.sh"
command -v node   >/dev/null 2>&1 || fail "node not found. Install Node.js 20.9 or later."
ok "anvil, forge, node found"

# ─────────────────────────────────────────────────────────────────────────────
# 2. MongoDB check (informational only — not started automatically)
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== MongoDB ==="

if mongosh --eval "db.runCommand({ping:1})" --quiet 2>/dev/null | grep -q '"ok"'; then
  ok "MongoDB is running"
else
  warn "Could not confirm that MongoDB is running on the default port."
  warn "Start it with: docker run -d --name minerals-mongo -p 127.0.0.1:27017:27017 mongo:7"
  warn "Without the MongoDB set in $ENV_FILE, the API routes will fail."
fi

# ─────────────────────────────────────────────────────────────────────────────
# 3. Start Anvil (if not already running)
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Anvil ==="

if curl -s -X POST "$RPC_URL" \
     -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}' \
     2>/dev/null | grep -q '"result"'; then
  ok "Anvil already running on $RPC_URL"
else
  log "Starting Anvil (logging to .run/anvil.log)..."
  anvil --port "$ANVIL_PORT" > "$RUN_DIR/anvil.log" 2>&1 &
  ANVIL_PID=$!
  echo "$ANVIL_PID" > "$RUN_DIR/anvil.pid"
  echo "  PID: $ANVIL_PID"

  # Wait up to 10s for Anvil to be ready
  for i in $(seq 1 10); do
    if curl -s -X POST "$RPC_URL" \
         -H "Content-Type: application/json" \
         -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}' \
         2>/dev/null | grep -q '"result"'; then
      ok "Anvil is ready"
      break
    fi
    if [ "$i" -eq 10 ]; then
      fail "Anvil did not start in time. Check .run/anvil.log for details."
    fi
    sleep 1
  done
fi

# ─────────────────────────────────────────────────────────────────────────────
# 4. Build the contract
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Smart Contract Build ==="

cd sc
if [ ! -d lib/forge-std ]; then
  log "forge-std not found — installing it..."
  forge install foundry-rs/forge-std@v1.15.0 --no-git
fi
log "Running forge build..."
forge build --silent 2>/dev/null || forge build 2>&1 | grep -v "^note\[" | tail -5
ok "Build complete"

# ─────────────────────────────────────────────────────────────────────────────
# 5. Deploy the contract
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Contract Deployment ==="

log "Deploying IndustrialTraceability to $RPC_URL..."

DEPLOY_OUTPUT=$(forge create \
  src/IndustrialTraceability.sol:IndustrialTraceability \
  --rpc-url "$RPC_URL" \
  --private-key "$ADMIN_PRIVATE_KEY" \
  --broadcast 2>&1)

CONTRACT_ADDRESS=$(echo "$DEPLOY_OUTPUT" | grep "Deployed to:" | awk '{print $3}')

if [ -z "$CONTRACT_ADDRESS" ]; then
  echo "$DEPLOY_OUTPUT"
  fail "Could not extract deployed contract address."
fi

ok "Contract deployed at: $CONTRACT_ADDRESS"
cd ..

# ─────────────────────────────────────────────────────────────────────────────
# 6. Create/update web/.env.local
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Environment File ==="

# Seed from example if .env.local doesn't exist yet
if [ ! -f "$ENV_FILE" ]; then
  if [ -f "$ENV_EXAMPLE" ]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    log "Created $ENV_FILE from example"
  else
    # Write a minimal .env.local from scratch
    cat > "$ENV_FILE" <<EOF
# Blockchain
NEXT_PUBLIC_CONTRACT_ADDRESS=
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_RPC_URL=http://localhost:8545

# MongoDB
MONGODB_URI=mongodb://localhost:27017/electronics-traceability

# Pinata IPFS
PINATA_API_KEY=
PINATA_SECRET_KEY=
PINATA_GATEWAY=https://gateway.pinata.cloud

# Admin
NEXT_PUBLIC_ADMIN_ADDRESS=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
EOF
    log "Created minimal $ENV_FILE"
  fi
fi

# Set a variable in .env.local (sed -i.bak works on both macOS and Linux)
set_env() {
  if grep -q "^$1=" "$ENV_FILE"; then
    sed -i.bak "s|^$1=.*|$1=$2|" "$ENV_FILE"
    rm -f "$ENV_FILE.bak"
  else
    echo "$1=$2" >> "$ENV_FILE"
  fi
}

set_env NEXT_PUBLIC_CONTRACT_ADDRESS "$CONTRACT_ADDRESS"
set_env NEXT_PUBLIC_RPC_URL "$RPC_URL"

ok "NEXT_PUBLIC_CONTRACT_ADDRESS set to $CONTRACT_ADDRESS"

# Warn if Pinata credentials are still placeholder
if grep -q "PINATA_API_KEY=your_key_here\|PINATA_API_KEY=$\|PINATA_API_KEY= " "$ENV_FILE"; then
  warn "PINATA_API_KEY is not set in $ENV_FILE — certificate uploads will fail."
fi
if grep -q "PINATA_SECRET_KEY=your_secret_here\|PINATA_SECRET_KEY=$\|PINATA_SECRET_KEY= " "$ENV_FILE"; then
  warn "PINATA_SECRET_KEY is not set in $ENV_FILE — certificate uploads will fail."
fi

# ─────────────────────────────────────────────────────────────────────────────
# 7. Start the web app
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Web App ==="

if lsof -ti:"$WEB_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  ok "Something already running on port $WEB_PORT — skipping the web app"
else
  if [ ! -d "web/node_modules" ]; then
    log "node_modules not found — running npm ci..."
    (cd web && npm ci --silent)
    ok "Dependencies installed"
  fi

  log "Starting Next.js dev server (logging to .run/nextjs.log)..."
  (cd web && exec ./node_modules/.bin/next dev -p "$WEB_PORT" > "$RUN_DIR/nextjs.log" 2>&1) &
  NEXTJS_PID=$!
  echo "$NEXTJS_PID" > "$RUN_DIR/nextjs.pid"
  echo "  PID: $NEXTJS_PID"

  # Wait up to 20s for the server to be ready
  for i in $(seq 1 20); do
    if curl -s http://localhost:$WEB_PORT >/dev/null 2>&1; then
      ok "Next.js is ready at http://localhost:$WEB_PORT"
      break
    fi
    if [ "$i" -eq 20 ]; then
      warn "Next.js did not respond in time. Check .run/nextjs.log for details."
      break
    fi
    sleep 1
  done
fi

# ─────────────────────────────────────────────────────────────────────────────
# 8. Summary
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== Ready ==="
echo ""
echo "  Contract:  $CONTRACT_ADDRESS"
echo "  RPC:       $RPC_URL"
echo "  Chain ID:  31337"
echo ""
echo "  Frontend:  http://localhost:$WEB_PORT"
echo ""
echo "  MetaMask network:"
echo "    RPC URL:  http://127.0.0.1:$ANVIL_PORT"
echo "    Chain ID: 31337"
echo "    Symbol:   ETH"
echo ""
echo "  Test accounts (import private keys into MetaMask):"
echo "    Admin       0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
echo "    Extractor   0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
echo "    Smelter     0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"
echo "    Manufacturer 0x90F79bf6EB2c4f870365E785982E1f101E93b906"
echo "    OEM         0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"
echo "    Certifier   0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"
echo ""
