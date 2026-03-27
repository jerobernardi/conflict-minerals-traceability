#!/usr/bin/env bash
# setup.sh — Electronics Supply Chain Traceability Platform
# Starts Anvil, deploys the contract, and updates web/.env.local.
# Run from the project root.

set -e

ADMIN_PRIVATE_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
RPC_URL="http://localhost:8545"
ENV_FILE="web/.env.local"
ENV_EXAMPLE="web/.env.local.example"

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
command -v node   >/dev/null 2>&1 || fail "node not found. Install Node.js v20."
ok "anvil, forge, node found"

# ─────────────────────────────────────────────────────────────────────────────
# 2. MongoDB check (informational only — not started automatically)
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "=== MongoDB ==="

if mongosh --eval "db.runCommand({ping:1})" --quiet 2>/dev/null | grep -q '"ok"'; then
  ok "MongoDB is running"
else
  warn "MongoDB does not appear to be running."
  warn "Start it with: brew services start mongodb-community"
  warn "The app will start but API routes will fail until MongoDB is up."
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
  log "Starting Anvil (code-size-limit 40000, logging to /tmp/anvil.log)..."
  anvil --code-size-limit 40000 > /tmp/anvil.log 2>&1 &
  ANVIL_PID=$!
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
      fail "Anvil did not start in time. Check /tmp/anvil.log for details."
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

# Update NEXT_PUBLIC_CONTRACT_ADDRESS in place (works on both macOS and Linux)
if grep -q "NEXT_PUBLIC_CONTRACT_ADDRESS=" "$ENV_FILE"; then
  # macOS sed requires an empty string after -i
  sed -i '' "s|NEXT_PUBLIC_CONTRACT_ADDRESS=.*|NEXT_PUBLIC_CONTRACT_ADDRESS=$CONTRACT_ADDRESS|" "$ENV_FILE"
else
  echo "NEXT_PUBLIC_CONTRACT_ADDRESS=$CONTRACT_ADDRESS" >> "$ENV_FILE"
fi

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

if lsof -ti:3000 >/dev/null 2>&1; then
  ok "Something already running on port 3000 — skipping npm run dev"
else
  if [ ! -d "web/node_modules" ]; then
    log "node_modules not found — running npm install..."
    (cd web && npm install --silent)
    ok "Dependencies installed"
  fi

  log "Starting Next.js dev server (logging to /tmp/nextjs.log)..."
  (cd web && npm run dev > /tmp/nextjs.log 2>&1) &
  NEXTJS_PID=$!
  echo "  PID: $NEXTJS_PID"

  # Wait up to 20s for the server to be ready
  for i in $(seq 1 20); do
    if curl -s http://localhost:3000 >/dev/null 2>&1; then
      ok "Next.js is ready at http://localhost:3000"
      break
    fi
    if [ "$i" -eq 20 ]; then
      warn "Next.js did not respond in time. Check /tmp/nextjs.log for details."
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
echo "  Frontend:  http://localhost:3000"
echo ""
echo "  MetaMask network:"
echo "    RPC URL:  http://127.0.0.1:8545"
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
