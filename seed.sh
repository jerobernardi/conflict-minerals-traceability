#!/usr/bin/env bash
# seed.sh — Demo seed for Electronics Supply Chain Traceability Platform
#
# Populates the deployed contract with a complete cobalt supply chain:
#
#   Congo Cobalt Mine (Extractor)
#     → Umicore Refining (Smelter)
#       → CATL Battery Technologies (Manufacturer)
#         → [Transfer #3 left PENDING — OEM accepts this live during the demo]
#
# Certificates:
#   #1 — ConflictFree on Material #1 (Cobalt Ore)
#   #2 — Origin      on Material #2 (Refined Cobalt)
#
# Account #6 (Distributor / Arrow Electronics) is intentionally NOT seeded —
# it is registered live during the demo to show the registration + approval flow.
#
# Prerequisites:
#   - Anvil running on localhost:8545
#   - Contract deployed (run ./setup.sh first — reads address from web/.env.local)
#   - cast available (part of Foundry)
#
# Usage:
#   bash seed.sh

set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

log()  { echo "    $1"; }
ok()   { echo "    [OK] $1"; }
fail() { echo "    [ERROR] $1" >&2; exit 1; }
step() {
  echo ""
  echo "══════════════════════════════════════════════════════"
  echo "  $1"
  echo "══════════════════════════════════════════════════════"
}

# ─────────────────────────────────────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────────────────────────────────────

RPC_URL="${RPC_URL:-http://localhost:8545}"
ENV_FILE="web/.env.local"

[[ -f "$ENV_FILE" ]] || fail "$ENV_FILE not found. Run ./setup.sh first."

CONTRACT=$(grep "^NEXT_PUBLIC_CONTRACT_ADDRESS=" "$ENV_FILE" | cut -d= -f2 | tr -d '[:space:]')
[[ -n "$CONTRACT" && "$CONTRACT" != "0x" && "$CONTRACT" != "" ]] \
  || fail "NEXT_PUBLIC_CONTRACT_ADDRESS is empty in $ENV_FILE. Run ./setup.sh first."

echo ""
echo "══════════════════════════════════════════════════════"
echo "  SEED — Electronics Supply Chain Traceability"
echo "══════════════════════════════════════════════════════"
echo ""
echo "  Contract : $CONTRACT"
echo "  RPC      : $RPC_URL"
echo ""

# ─────────────────────────────────────────────────────────────────────────────
# Anvil default accounts
# ─────────────────────────────────────────────────────────────────────────────
# Index 0 — Admin
ADMIN_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
# Index 1 — Extractor
EXTRACTOR_KEY="0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
EXTRACTOR_ADDR="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
# Index 2 — Smelter
SMELTER_KEY="0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
SMELTER_ADDR="0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"
# Index 3 — Manufacturer
MANUFACTURER_KEY="0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"
MANUFACTURER_ADDR="0x90F79bf6EB2c4f870365E785982E1f101E93b906"
# Index 4 — OEM
OEM_KEY="0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a"
OEM_ADDR="0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"
# Index 5 — Certifier
CERTIFIER_KEY="0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba"
CERTIFIER_ADDR="0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"
# Index 6 — Distributor (NOT seeded — registered live during demo)
# DISTRIBUTOR_ADDR="0x976EA74026E726554dB657fA54763abd0C3a0aa9"
# DISTRIBUTOR_KEY="0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e"

# cast send shorthand
csend() {
  local key=$1; shift
  cast send \
    --rpc-url "$RPC_URL" \
    --private-key "$key" \
    "$CONTRACT" \
    "$@" \
    --quiet
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 1 — Register actors
# ─────────────────────────────────────────────────────────────────────────────
# ActorRole enum: Extractor=1, Smelter=2, Manufacturer=3, OEM=4, Certifier=6

step "STEP 1/9 — Register actors"

log "Registering Extractor: Congo Cobalt Mining Co. (Kolwezi, DRC)..."
csend "$EXTRACTOR_KEY" \
  "registerActor(string,uint8,string)" \
  "Congo Cobalt Mining Co." 1 "Kolwezi, DRC"
ok "Extractor registered"

log "Registering Smelter: Umicore Refining (Olen, Belgium)..."
csend "$SMELTER_KEY" \
  "registerActor(string,uint8,string)" \
  "Umicore Refining" 2 "Olen, Belgium"
ok "Smelter registered"

log "Registering Manufacturer: CATL Battery Technologies (Ningde, China)..."
csend "$MANUFACTURER_KEY" \
  "registerActor(string,uint8,string)" \
  "CATL Battery Technologies" 3 "Ningde, China"
ok "Manufacturer registered"

log "Registering OEM: Helix Electronics (Shenzhen, China)..."
csend "$OEM_KEY" \
  "registerActor(string,uint8,string)" \
  "Helix Electronics" 4 "Shenzhen, China"
ok "OEM registered"

log "Registering Certifier: RMI Compliance Services (Washington DC, USA)..."
csend "$CERTIFIER_KEY" \
  "registerActor(string,uint8,string)" \
  "RMI Compliance Services" 6 "Washington DC, USA"
ok "Certifier registered"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 2 — Admin approves all actors + grants certified-issuer to Certifier
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 2/9 — Admin approves actors + certifies issuer"

for ADDR in "$EXTRACTOR_ADDR" "$SMELTER_ADDR" "$MANUFACTURER_ADDR" "$OEM_ADDR" "$CERTIFIER_ADDR"; do
  log "Approving $ADDR..."
  csend "$ADMIN_KEY" "approveActor(address)" "$ADDR"
done
ok "All 5 actors approved"

log "Granting certified-issuer status to Certifier..."
csend "$ADMIN_KEY" "certifyIssuer(address)" "$CERTIFIER_ADDR"
ok "Certifier certified as issuer — can now issue on-chain certificates"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 3 — Material #1: Cobalt Ore Batch (Extractor)
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 3/9 — Material #1: Cobalt Ore Batch (Extractor)"

log "Creating Material #1: 500 kg Cobalt Ore from Kolwezi Mine..."
csend "$EXTRACTOR_KEY" \
  "createMaterial(string,string,uint256,string)" \
  "Cobalt" "Kolwezi Mine, DRC" 500 "kg"
ok "Material #1 created"

log "Recording Extraction process on Material #1..."
csend "$EXTRACTOR_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  1 "Extraction" "Kolwezi Mine, DRC" 500 500 \
  '{"depth_m":120,"method":"semi-mechanized","workers":24,"shift":"morning","batch":"KOL-2026-03"}'
ok "Extraction process recorded (Process #1)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 4 — Transfer #1: Material #1  Extractor → Smelter  [ACCEPTED]
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 4/9 — Transfer #1: Cobalt Ore → Smelter  [ACCEPTED]"

log "Extractor requests transfer of Material #1 to Smelter..."
csend "$EXTRACTOR_KEY" \
  "requestTransfer(uint256,address,uint256)" \
  1 "$SMELTER_ADDR" 500
ok "Transfer #1 requested"

log "Smelter accepts Transfer #1..."
csend "$SMELTER_KEY" "acceptTransfer(uint256)" 1
ok "Transfer #1 accepted — Smelter now owns Material #1"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 5 — Material #2: Refined Cobalt Lot (Smelter, derived from #1)
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 5/9 — Material #2: Refined Cobalt Lot (Smelter)"

log "Creating Material #2: 480 kg Refined Cobalt derived from Material #1..."
log "(20 kg lost to waste/merma during smelting)"
csend "$SMELTER_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Cobalt" "[1]" 480 "kg"
ok "Material #2 created (parentId: [1])"

log "Recording Smelting process on Material #2..."
csend "$SMELTER_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  2 "Smelting" "Umicore Refinery, Olen" 480 480 \
  '{"purity_pct":"99.8","temp_c":1495,"furnace":"EAF-3","duration_h":8,"lot":"UMI-2026-041"}'
ok "Smelting process recorded (Process #2)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 6 — Transfer #2: Material #2  Smelter → Manufacturer  [ACCEPTED]
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 6/9 — Transfer #2: Refined Cobalt → Manufacturer  [ACCEPTED]"

log "Smelter requests transfer of Material #2 to Manufacturer..."
csend "$SMELTER_KEY" \
  "requestTransfer(uint256,address,uint256)" \
  2 "$MANUFACTURER_ADDR" 480
ok "Transfer #2 requested"

log "Manufacturer accepts Transfer #2..."
csend "$MANUFACTURER_KEY" "acceptTransfer(uint256)" 2
ok "Transfer #2 accepted — Manufacturer now owns Material #2"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 7 — Material #3: Battery Cell Array (Manufacturer, derived from #2)
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 7/9 — Material #3: Battery Cell Array (Manufacturer)"

log "Creating Material #3: 1,200-unit Battery Cell Array derived from Material #2..."
csend "$MANUFACTURER_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Cobalt" "[2]" 1200 "units"
ok "Material #3 created (parentId: [2])"

log "Recording ComponentFabrication process on Material #3..."
csend "$MANUFACTURER_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  3 "ComponentFabrication" "CATL Plant B, Ningde" 1200 1200 \
  '{"capacity_mah":5000,"chemistry":"NMC-811","form_factor":"21700","yield_pct":97,"batch":"CATL-2026-B"}'
ok "ComponentFabrication process recorded (Process #3)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 8 — Transfer #3: Material #3  Manufacturer → OEM  [PENDING — live demo]
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 8/9 — Transfer #3: Battery Cells → OEM  [left PENDING for live demo]"

log "Manufacturer requests transfer of Material #3 to OEM..."
csend "$MANUFACTURER_KEY" \
  "requestTransfer(uint256,address,uint256)" \
  3 "$OEM_ADDR" 1200
ok "Transfer #3 requested — intentionally left PENDING"
log "OEM will accept this live during the demo (Transfers page → Accept button)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 9 — Issue compliance certificates
# ─────────────────────────────────────────────────────────────────────────────
# CertificateType enum: Origin=0, ConflictFree=7
# Expiry: 2028-01-01 = Unix timestamp 1830384000

step "STEP 9/9 — Issue compliance certificates"

EXPIRY=1830384000
# SHA-256 hashes (representative values for demo PDFs)
HASH_ORE="a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3"
HASH_REFINED="b94f6f125c79e3a5ffaa826f584c10d52ada669e6762051b826b55776d05a15c"
# IPFS CIDs (Pinata demo CIDs — replace with real ones if Pinata is configured)
CID_ORE="ipfs://QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco"
CID_REFINED="ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG"

log "Certificate #1 — ConflictFree on Material #1 (Cobalt Ore)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  1 7 "RMI Compliance Services" "$HASH_ORE" "$CID_ORE" "$EXPIRY"
ok "Certificate #1 issued (ConflictFree / Material #1)"

log "Certificate #2 — Origin on Material #2 (Refined Cobalt)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  2 0 "RMI Compliance Services" "$HASH_REFINED" "$CID_REFINED" "$EXPIRY"
ok "Certificate #2 issued (Origin / Material #2)"

# ─────────────────────────────────────────────────────────────────────────────
# Trigger MongoDB sync (best-effort — Next.js may not be running yet)
# ─────────────────────────────────────────────────────────────────────────────

echo ""
log "Triggering MongoDB index sync..."
if curl -s --max-time 5 -X POST "http://localhost:3000/api/sync" -o /dev/null 2>&1; then
  ok "MongoDB sync triggered via /api/sync"
else
  log "(Next.js not running yet — open the app and the sync runs on startup)"
fi

# ─────────────────────────────────────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "══════════════════════════════════════════════════════"
echo "  SEED COMPLETE"
echo "══════════════════════════════════════════════════════"
echo ""
echo "  Actors (5 — all approved):"
echo "    Extractor    Congo Cobalt Mining Co.     0x7099..."
echo "    Smelter      Umicore Refining             0x3C44..."
echo "    Manufacturer CATL Battery Technologies   0x90F7..."
echo "    OEM          Helix Electronics            0x15d3..."
echo "    Certifier    RMI Compliance Services      0x9965..."
echo ""
echo "  Materials:"
echo "    #1  Cobalt Ore Batch     500 kg      [owner: Smelter after transfer]"
echo "    #2  Refined Cobalt Lot   480 kg      [owner: Manufacturer after transfer]"
echo "    #3  Battery Cell Array   1200 units  [owner: Manufacturer — transfer PENDING]"
echo ""
echo "  Transfers:"
echo "    #1  Material #1  Extractor → Smelter      ACCEPTED"
echo "    #2  Material #2  Smelter → Manufacturer   ACCEPTED"
echo "    #3  Material #3  Manufacturer → OEM       PENDING  ← accept live"
echo ""
echo "  Certificates:"
echo "    #1  ConflictFree  Material #1  RMI Compliance Services  exp 2028-01-01"
echo "    #2  Origin        Material #2  RMI Compliance Services  exp 2028-01-01"
echo ""
echo "  Not yet seeded (for live demo):"
echo "    - Distributor account #6 (0x976E...) — registers live"
echo "    - Material #4 (OEM assembly) — created live"
echo "    - Certificate #3 on Material #4 — issued live"
echo ""
echo "  Next:"
echo "    cd web && npm run dev"
echo "    Open http://localhost:3000"
echo "    MetaMask: connect OEM account (0x15d3...)"
echo ""
