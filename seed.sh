#!/usr/bin/env bash
# seed.sh — Rich demo seed for Electronics Supply Chain Traceability Platform
#
# Simulates ~1 month of platform activity across three mineral supply chains,
# producing a 10-node graph ready for Cytoscape.js visualization.
#
# ┌─ COBALT CHAIN (complete end-to-end delivery) ─────────────────────────────┐
# │                                                                             │
# │  Extractor (#1 Cobalt Ore A, 500 kg) ──┐                                  │
# │                                         ├─► #3 Refined Cobalt (750 kg)     │
# │  Extractor (#2 Cobalt Ore B, 280 kg) ──┘    └─► #4 Battery Cells (2000u)  │
# │                                                   ├─► #5 EV Battery (150u) │
# │                                                   │   [DELIVERED]           │
# │                                                   └─► #10 SS Battery (600u)│
# │                                                       [QualityCheck/PENDING]│
# └─────────────────────────────────────────────────────────────────────────────┘
#
# ┌─ TANTALUM CHAIN (in progress — transfer PENDING for live demo) ────────────┐
# │  Extractor (#6 Tantalum Ore, 200 kg) ──► #7 Refined Tantalum (185 kg)     │
# │                                           [transfer PENDING → Manufacturer] │
# └─────────────────────────────────────────────────────────────────────────────┘
#
# ┌─ GOLD CHAIN (blocked / re-attempted) ─────────────────────────────────────┐
# │  Extractor (#8 Gold Concentrate, 45 kg)                                    │
# │    Transfer #8 → Smelter [REJECTED — quality issue]                        │
# │    Transfer #9 → Smelter [PENDING — re-submission]                         │
# └─────────────────────────────────────────────────────────────────────────────┘
#
# ┌─ COLTAN (brand new — just arrived) ───────────────────────────────────────┐
# │  Extractor (#9 Coltan Ore Sample, 80 kg) [Created — no transfer yet]       │
# └─────────────────────────────────────────────────────────────────────────────┘
#
# Materials (10 total):
#   #1   Cobalt Ore Batch A        500 kg    Extractor → Smelter (delivered)
#   #2   Cobalt Ore Batch B        280 kg    Extractor → Smelter (delivered)
#   #3   Refined Cobalt Lot        750 kg    Smelter [1+2] → Manufacturer (delivered)
#   #4   Battery Cell Array       2000 units Manufacturer [3] → OEM (delivered)
#   #5   EV Battery Pack Mk1       150 units OEM [4] → Distributor  [DELIVERED]
#   #6   Tantalum Ore Batch        200 kg    Extractor → Smelter (delivered)
#   #7   Refined Tantalum Lot      185 kg    Smelter [6] → Manufacturer  [PENDING ← demo]
#   #8   Gold Concentrate           45 kg    Extractor → transfer REJECTED + PENDING
#   #9   Coltan Ore Sample          80 kg    Extractor — just created
#   #10  Solid State Battery Module 600 units Manufacturer [3] → OEM  [QualityCheck/PENDING ← demo]
#
# Transfers (10 total):
#   T1   Mat #1  Extractor → Smelter       ACCEPTED
#   T2   Mat #2  Extractor → Smelter       ACCEPTED
#   T3   Mat #3  Smelter → Manufacturer    ACCEPTED
#   T4   Mat #4  Manufacturer → OEM        ACCEPTED
#   T5   Mat #5  OEM → Distributor         ACCEPTED  (status → Delivered)
#   T6   Mat #6  Extractor → Smelter       ACCEPTED
#   T7   Mat #7  Smelter → Manufacturer    PENDING   ← accept live during demo
#   T8   Mat #8  Extractor → Smelter       REJECTED  (quality issue)
#   T9   Mat #8  Extractor → Smelter       PENDING   (re-submission)
#   T10  Mat #10 Manufacturer → OEM        PENDING   ← accept live during demo
#
# Certificates (7 total — 6 valid, 1 revoked):
#   #1   ConflictFree   Material #1   valid
#   #2   Origin         Material #2   valid
#   #3   Sustainability Material #3   valid
#   #4   Quality        Material #4   valid
#   #5   RMI            Material #5   valid
#   #6   ConflictFree   Material #6   valid
#   #7   ISO9001        Material #8   REVOKED (gold quality issue)
#
# Live demo opportunities:
#   - Accept Transfer #7 as Manufacturer (Tantalum → Manufacturer)
#   - Accept Transfer #10 as OEM (Solid State Battery → OEM)
#   - Register a new Auditor account (shows actor registration + approval flow)
#
# Prerequisites:
#   - Anvil running on localhost:8545
#   - Contract deployed (run ./setup.sh first — reads address from web/.env.local)
#   - cast available (part of Foundry)
#
# Usage:
#   bash seed.sh          (ANVIL_PORT and WEB_PORT override the default ports)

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

RPC_URL="${RPC_URL:-http://localhost:${ANVIL_PORT:-8545}}"
WEB_URL="http://localhost:${WEB_PORT:-3000}"
ENV_FILE="web/.env.local"

[[ -f "$ENV_FILE" ]] || fail "$ENV_FILE not found. Run ./setup.sh first."

CONTRACT=$(grep "^NEXT_PUBLIC_CONTRACT_ADDRESS=" "$ENV_FILE" | cut -d= -f2 | tr -d '[:space:]')
[[ -n "$CONTRACT" && "$CONTRACT" != "0x" && "$CONTRACT" != "" ]] \
  || fail "NEXT_PUBLIC_CONTRACT_ADDRESS is empty in $ENV_FILE. Run ./setup.sh first."

echo ""
echo "══════════════════════════════════════════════════════"
echo "  SEED — Electronics Supply Chain Traceability"
echo "  Simulating ~1 month of platform activity (10 materials)"
echo "══════════════════════════════════════════════════════"
echo ""
echo "  Contract : $CONTRACT"
echo "  RPC      : $RPC_URL"
echo ""

# ─────────────────────────────────────────────────────────────────────────────
# Anvil default accounts: public, well-known keys. Local testing only — never
# send real funds to them.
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
# Index 6 — Distributor (included in seed — Example Distribution)
DISTRIBUTOR_KEY="0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e"
DISTRIBUTOR_ADDR="0x976EA74026E726554dB657fA54763abd0C3a0aa9"
# Index 7 — Auditor (NOT seeded — registered live during demo to show actor approval flow)
# AUDITOR_ADDR="0x14dC79964da2C08b23698B3D3cc7Ca32193d9955"
# AUDITOR_KEY="0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356"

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
# STEP 1/10 — Register actors
# ─────────────────────────────────────────────────────────────────────────────
# ActorRole enum: Extractor=1, Smelter=2, Manufacturer=3, OEM=4, Distributor=5, Certifier=6

step "STEP 1/10 — Register actors (6)"

log "Registering Extractor: Example Mining Co. (Kolwezi, DRC)..."
csend "$EXTRACTOR_KEY" \
  "registerActor(string,uint8,string)" \
  "Example Mining Co." 1 "Kolwezi, DRC"
ok "Extractor registered"

log "Registering Smelter: Example Smelting Works (Antwerp, Belgium)..."
csend "$SMELTER_KEY" \
  "registerActor(string,uint8,string)" \
  "Example Smelting Works" 2 "Antwerp, Belgium"
ok "Smelter registered"

log "Registering Manufacturer: Example Battery Cells (Shanghai, China)..."
csend "$MANUFACTURER_KEY" \
  "registerActor(string,uint8,string)" \
  "Example Battery Cells" 3 "Shanghai, China"
ok "Manufacturer registered"

log "Registering OEM: Example Electronics (Shenzhen, China)..."
csend "$OEM_KEY" \
  "registerActor(string,uint8,string)" \
  "Example Electronics" 4 "Shenzhen, China"
ok "OEM registered"

log "Registering Distributor: Example Distribution (Phoenix, AZ, USA)..."
csend "$DISTRIBUTOR_KEY" \
  "registerActor(string,uint8,string)" \
  "Example Distribution" 5 "Phoenix, AZ, USA"
ok "Distributor registered"

log "Registering Certifier: Example Certification Body (Boston, USA)..."
csend "$CERTIFIER_KEY" \
  "registerActor(string,uint8,string)" \
  "Example Certification Body" 6 "Boston, USA"
ok "Certifier registered"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 2/10 — Admin approves all actors + grants certified-issuer to Certifier
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 2/10 — Admin approves actors + certifies issuer"

for ADDR in "$EXTRACTOR_ADDR" "$SMELTER_ADDR" "$MANUFACTURER_ADDR" "$OEM_ADDR" "$DISTRIBUTOR_ADDR" "$CERTIFIER_ADDR"; do
  log "Approving $ADDR..."
  csend "$ADMIN_KEY" "approveActor(address)" "$ADDR"
done
ok "All 6 actors approved"

log "Granting certified-issuer status to Certifier..."
csend "$ADMIN_KEY" "certifyIssuer(address)" "$CERTIFIER_ADDR"
ok "Certifier certified as issuer — can now issue on-chain certificates"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 3/10 — Cobalt Ore extractions (#1 and #2) + transfers to Smelter
# Week 1 of platform: two cobalt batches extracted and shipped to the Smelter
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 3/10 — Cobalt Ore extractions (Materials #1 and #2) + transfers to Smelter"

# Material #1 — Cobalt Ore Batch A (Demo Mine A, Shaft 3)
log "Creating Material #1: 500 kg Cobalt Ore Batch A — Demo Mine A, Shaft 3..."
csend "$EXTRACTOR_KEY" \
  "createMaterial(string,string,uint256,string)" \
  "Cobalt" "Demo Mine A, DRC" 500 "kg"
csend "$EXTRACTOR_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  1 "Extraction" "Demo Mine A, Shaft 3, DRC" 500 500 \
  '{"depth_m":120,"method":"semi-mechanized","workers":24,"shift":"morning","batch":"DMA-2026-01","date":"2026-02-03"}'
ok "Material #1 created + Extraction process recorded (Process #1)"

# Material #2 — Cobalt Ore Batch B (Demo Mine B)
log "Creating Material #2: 280 kg Cobalt Ore Batch B — Demo Mine B..."
csend "$EXTRACTOR_KEY" \
  "createMaterial(string,string,uint256,string)" \
  "Cobalt" "Demo Mine B, DRC" 280 "kg"
csend "$EXTRACTOR_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  2 "Extraction" "Demo Mine B, DRC" 280 280 \
  '{"depth_m":95,"method":"open-pit","workers":18,"shift":"afternoon","batch":"DMB-2026-02","date":"2026-02-10"}'
ok "Material #2 created + Extraction process recorded (Process #2)"

# Transfer #1 — Cobalt Ore Batch A → Smelter [ACCEPTED]
log "Extractor requests Transfer #1: Material #1 → Smelter..."
csend "$EXTRACTOR_KEY" "requestTransfer(uint256,address,uint256)" 1 "$SMELTER_ADDR" 500
log "Smelter accepts Transfer #1..."
csend "$SMELTER_KEY" "acceptTransfer(uint256)" 1
ok "Transfer #1 accepted — Smelter now custodian of Material #1 (Cobalt Ore Batch A)"

# Transfer #2 — Cobalt Ore Batch B → Smelter [ACCEPTED]
log "Extractor requests Transfer #2: Material #2 → Smelter..."
csend "$EXTRACTOR_KEY" "requestTransfer(uint256,address,uint256)" 2 "$SMELTER_ADDR" 280
log "Smelter accepts Transfer #2..."
csend "$SMELTER_KEY" "acceptTransfer(uint256)" 2
ok "Transfer #2 accepted — Smelter now custodian of Material #2 (Cobalt Ore Batch B)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 4/10 — Smelter merges both cobalt batches into Refined Cobalt Lot (#3)
# Week 2: the Smelter smelts batches A+B into a single refined lot, ships to the Manufacturer
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 4/10 — Material #3: Refined Cobalt Lot (Smelter, merged from #1 + #2)"

log "Smelter creates Material #3: 750 kg Refined Cobalt Lot (derived from #1 + #2)..."
log "(30 kg lost to merma: 500+280=780 in, 750 out)"
csend "$SMELTER_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Cobalt" "[1,2]" 750 "kg"
csend "$SMELTER_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  3 "Smelting" "Example Smelter EAF-3, Antwerp" 780 750 \
  '{"purity_pct":"99.8","temp_c":1495,"furnace":"EAF-3","duration_h":8,"lot":"ESW-2026-041","date":"2026-02-14"}'
ok "Material #3 created + Smelting process recorded (Process #3)"

# Transfer #3 — Refined Cobalt → Manufacturer [ACCEPTED]
log "Smelter requests Transfer #3: Material #3 → Manufacturer..."
csend "$SMELTER_KEY" "requestTransfer(uint256,address,uint256)" 3 "$MANUFACTURER_ADDR" 750
log "Manufacturer accepts Transfer #3..."
csend "$MANUFACTURER_KEY" "acceptTransfer(uint256)" 3
ok "Transfer #3 accepted — Manufacturer now custodian of Material #3 (Refined Cobalt Lot)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 5/10 — Manufacturer fabricates Battery Cell Array (#4) from Refined Cobalt
# Week 2: the Manufacturer produces 2000 NMC-811 cylindrical battery cells, ships to OEM
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 5/10 — Material #4: Battery Cell Array (Manufacturer, derived from #3)"

log "Manufacturer creates Material #4: 2,000-unit Battery Cell Array (derived from #3)..."
csend "$MANUFACTURER_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Cobalt" "[3]" 2000 "units"
csend "$MANUFACTURER_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  4 "ComponentFabrication" "Example Battery Plant B, Shanghai" 2000 2000 \
  '{"capacity_mah":5000,"chemistry":"NMC-811","form_factor":"21700","yield_pct":97,"batch":"EBC-2026-B01","date":"2026-02-20"}'
ok "Material #4 created + ComponentFabrication process recorded (Process #4)"

# Transfer #4 — Battery Cells → OEM [ACCEPTED]
log "Manufacturer requests Transfer #4: Material #4 → OEM..."
csend "$MANUFACTURER_KEY" "requestTransfer(uint256,address,uint256)" 4 "$OEM_ADDR" 2000
log "OEM accepts Transfer #4..."
csend "$OEM_KEY" "acceptTransfer(uint256)" 4
ok "Transfer #4 accepted — OEM now custodian of Material #4 (Battery Cell Array)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 6/10 — OEM assembles EV Battery Pack (#5) + delivers to Distributor
# Week 3: Example Electronics assembles packs, Example Distribution takes delivery
# MaterialStatus.Delivered = 5
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 6/10 — Material #5: EV Battery Pack Mk1 (OEM, derived from #4) → DELIVERED"

log "OEM creates Material #5: 150-unit EV Battery Pack Mk1 (derived from #4)..."
csend "$OEM_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Cobalt" "[4]" 150 "units"
csend "$OEM_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  5 "Assembly" "Example Electronics Plant 2, Shenzhen" 150 150 \
  '{"model":"EXE-EV-48V-200Ah","cells_per_pack":96,"bms":"CAN2.0","ip_rating":"IP67","batch":"EXE-2026-P01","date":"2026-02-28"}'
ok "Material #5 created + Assembly process recorded (Process #5)"

# Transfer #5 — EV Battery Pack → Distributor [ACCEPTED]
log "OEM requests Transfer #5: Material #5 → Distributor..."
csend "$OEM_KEY" "requestTransfer(uint256,address,uint256)" 5 "$DISTRIBUTOR_ADDR" 150
log "Distributor accepts Transfer #5..."
csend "$DISTRIBUTOR_KEY" "acceptTransfer(uint256)" 5

# Mark Material #5 as Delivered (MaterialStatus.Delivered = 5)
log "Distributor marks Material #5 as Delivered..."
csend "$DISTRIBUTOR_KEY" "updateMaterialStatus(uint256,uint8)" 5 5
ok "Transfer #5 accepted — Material #5 status set to DELIVERED (Example Distribution)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 7/10 — Tantalum chain: extraction (#6) → smelting (#7) → PENDING transfer
# Week 2-3: New mineral onboarded. Tantalum refined but awaiting Manufacturer pickup.
# Transfer #7 intentionally left PENDING — Manufacturer accepts live during demo.
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 7/10 — Tantalum chain: Ore #6 → Refined #7 [Transfer PENDING ← demo]"

# Material #6 — Tantalum Ore Batch (Demo Mine C)
log "Creating Material #6: 200 kg Tantalum Ore Batch — Demo Mine C, DRC..."
csend "$EXTRACTOR_KEY" \
  "createMaterial(string,string,uint256,string)" \
  "Tantalum" "Demo Mine C, DRC" 200 "kg"
csend "$EXTRACTOR_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  6 "Extraction" "Demo Mine C, DRC" 200 200 \
  '{"depth_m":80,"method":"artisanal","workers":12,"batch":"DMC-2026-T01","date":"2026-02-18"}'
ok "Material #6 created + Extraction process recorded (Process #6)"

# Transfer #6 — Tantalum Ore → Smelter [ACCEPTED]
log "Extractor requests Transfer #6: Material #6 → Smelter..."
csend "$EXTRACTOR_KEY" "requestTransfer(uint256,address,uint256)" 6 "$SMELTER_ADDR" 200
log "Smelter accepts Transfer #6..."
csend "$SMELTER_KEY" "acceptTransfer(uint256)" 6
ok "Transfer #6 accepted — Smelter now custodian of Material #6 (Tantalum Ore)"

# Material #7 — Refined Tantalum Lot (derived from #6)
log "Smelter creates Material #7: 185 kg Refined Tantalum Lot (derived from #6)..."
log "(15 kg lost to merma: 200 in, 185 out)"
csend "$SMELTER_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Tantalum" "[6]" 185 "kg"
csend "$SMELTER_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  7 "Smelting" "Example Smelter EAF-1, Antwerp" 200 185 \
  '{"purity_pct":"99.95","temp_c":3020,"furnace":"EAF-1","duration_h":6,"lot":"ESW-2026-T04","date":"2026-02-25"}'
ok "Material #7 created + Smelting process recorded (Process #7)"

# Transfer #7 — Refined Tantalum → Manufacturer [PENDING — live demo]
log "Smelter requests Transfer #7: Material #7 → Manufacturer..."
csend "$SMELTER_KEY" "requestTransfer(uint256,address,uint256)" 7 "$MANUFACTURER_ADDR" 185
ok "Transfer #7 requested — intentionally left PENDING"
log "(Manufacturer accepts this live during the demo → Transfers page → Accept)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 8/10 — Gold chain: extraction (#8) → transfer REJECTED → re-submitted PENDING
# Week 3: Gold batch rejected by Smelter due to contamination, re-submitted same week.
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 8/10 — Gold chain: Ore #8 [Transfer REJECTED then re-submitted PENDING]"

# Material #8 — Gold Concentrate Batch
log "Creating Material #8: 45 kg Gold Concentrate — Demo Mine D, DRC..."
csend "$EXTRACTOR_KEY" \
  "createMaterial(string,string,uint256,string)" \
  "Gold" "Demo Mine D, DRC" 45 "kg"
csend "$EXTRACTOR_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  8 "Extraction" "Demo Mine D Open Pit, DRC" 45 45 \
  '{"depth_m":45,"method":"open-pit","workers":8,"batch":"DMD-2026-G01","date":"2026-03-05"}'
ok "Material #8 created + Extraction process recorded (Process #8)"

# Transfer #8 — Gold → Smelter [REJECTED — quality issue]
log "Extractor requests Transfer #8: Material #8 → Smelter..."
csend "$EXTRACTOR_KEY" "requestTransfer(uint256,address,uint256)" 8 "$SMELTER_ADDR" 45
log "Smelter REJECTS Transfer #8 — gold concentrate shows mercury contamination..."
csend "$SMELTER_KEY" "rejectTransfer(uint256)" 8
ok "Transfer #8 REJECTED — Extractor retains custody of Material #8"

# Transfer #9 — Gold → Smelter [PENDING — re-submission after re-processing]
log "Extractor re-submits Transfer #9: Material #8 → Smelter (after remediation)..."
csend "$EXTRACTOR_KEY" "requestTransfer(uint256,address,uint256)" 8 "$SMELTER_ADDR" 45
ok "Transfer #9 requested — left PENDING (Smelter reviewing remediation report)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 9/10 — New arrivals: Coltan Ore (#9) + Solid State Battery Module (#10)
# Week 4: A new mineral batch arrives. Manufacturer starts second product line
#          from the same Refined Cobalt Lot (#3) — shows Y-branch in Cytoscape.
# MaterialStatus.QualityCheck = 3
# Transfer #10 intentionally left PENDING — OEM accepts live during demo.
# ─────────────────────────────────────────────────────────────────────────────

step "STEP 9/10 — New arrivals: Coltan Ore #9 + Solid State Battery Module #10"

# Material #9 — Coltan Ore Sample (brand new, no transfer)
log "Creating Material #9: 80 kg Coltan Ore Sample — Demo Mine E, DRC..."
csend "$EXTRACTOR_KEY" \
  "createMaterial(string,string,uint256,string)" \
  "Coltan" "Demo Mine E, DRC" 80 "kg"
csend "$EXTRACTOR_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  9 "Extraction" "Demo Mine E, DRC" 80 80 \
  '{"depth_m":35,"method":"artisanal","workers":6,"batch":"DME-2026-C01","date":"2026-03-15"}'
ok "Material #9 created — Coltan Ore Sample (no transfer requested yet)"

# Material #10 — Solid State Battery Module (second product from Material #3)
# Manufacturer still owns Material #3 — can derive a second product from the same refined lot.
# This creates the Y-branch in the Cytoscape graph: #3 → #4 and #3 → #10
log "Manufacturer creates Material #10: 600-unit Solid State Battery Module (derived from #3)..."
log "(Second product line from Refined Cobalt Lot — shows branching graph in Cytoscape)"
csend "$MANUFACTURER_KEY" \
  "createDerivedMaterial(string,uint256[],uint256,string)" \
  "Cobalt" "[3]" 600 "units"
csend "$MANUFACTURER_KEY" \
  "recordProcess(uint256,string,string,uint256,uint256,string)" \
  10 "ComponentFabrication" "Example Battery Plant A, Shanghai" 600 600 \
  '{"capacity_mah":8000,"chemistry":"LLZO-solid-state","form_factor":"prismatic","yield_pct":95,"batch":"EBC-2026-SS01","date":"2026-03-18"}'
ok "Material #10 created + ComponentFabrication process recorded (Process #10)"

# Set Material #10 to QualityCheck — awaiting quality approval before shipment
log "Manufacturer sets Material #10 status to QualityCheck..."
csend "$MANUFACTURER_KEY" "updateMaterialStatus(uint256,uint8)" 10 3
ok "Material #10 status → QualityCheck (pending approval)"

# Transfer #10 — Solid State Battery Module → OEM [PENDING — live demo]
log "Manufacturer requests Transfer #10: Material #10 → OEM..."
csend "$MANUFACTURER_KEY" "requestTransfer(uint256,address,uint256)" 10 "$OEM_ADDR" 600
ok "Transfer #10 requested — intentionally left PENDING"
log "(OEM accepts this live during the demo → Transfers page → Accept)"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 10/10 — Issue compliance certificates
# ─────────────────────────────────────────────────────────────────────────────
# CertificateType enum: Origin=0, Quality=1, Sustainability=2, ISO9001=3,
#                       ISO14001=4, RMI=5, ITSCI=6, ConflictFree=7
# Expiry: 2028-01-01 = Unix timestamp 1830384000

step "STEP 10/10 — Issue compliance certificates (6 valid + 1 revoked)"

EXPIRY=1830384000
ISSUER="Example Certification Body"

# Representative SHA-256 document hashes
HASH_1="a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3"
HASH_2="b94f6f125c79e3a5ffaa826f584c10d52ada669e6762051b826b55776d05a15c"
HASH_3="c3e5a7f9b2d4e6f8a1c3e5a7f9b2d4e6f8a1c3e5a7f9b2d4e6f8a1c3e5a7f9"
HASH_4="d4f7a2e5b8c1f4a7e2b5c8f1a4e7b2c5f8a1d4e7b2c5f8a1d4e7b2c5f8a1d4"
HASH_5="e5a8d3f6b1e4a7d2f5b8e1a4d7f2b5e8a1d4f7b2e5a8d3f6b1e4a7d2f5b8e1"
HASH_6="f6b9e4a1d7f2b5e8a1d4f7b2e5a8d3f6b1e4a7d2f5b8e1a4d7f2b5e8a1d4f7"
HASH_7="a7c2f5b8e1d4a7c2f5b8e1d4a7c2f5b8e1d4a7c2f5b8e1d4a7c2f5b8e1d4a7"

# Representative Pinata IPFS CIDs
CID_1="ipfs://QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco"
CID_2="ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG"
CID_3="ipfs://QmZbMoEXEMW74vfKzqRdeMwLJe8YfKDL2smQ4gj1yFt7zn"
CID_4="ipfs://QmaNLijGDQVmVZ5E9LL4eH1bDMJGzjKzxXXcNfv8Hpq2tR"
CID_5="ipfs://QmbFzAGxQEXxA1mDFz6TbzZzRn3jV9FuMq8kLxHDNrsPo4"
CID_6="ipfs://QmcGk2xAMnD4NHxEyqzT8aLGbJr6xFhCvW9KmBtsDq3ePv"
CID_7="ipfs://QmdHnJp3xBPqFyRvT7aKmCrEsLtGhWiX9NpBuEvDsFt5Ow"

# Cert #1 — ConflictFree on Material #1 (Cobalt Ore Batch A)
log "Certificate #1 — ConflictFree on Material #1 (Cobalt Ore Batch A)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  1 7 "$ISSUER" "$HASH_1" "$CID_1" "$EXPIRY"
ok "Certificate #1 issued (ConflictFree / Material #1)"

# Cert #2 — Origin on Material #2 (Cobalt Ore Batch B)
log "Certificate #2 — Origin on Material #2 (Cobalt Ore Batch B)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  2 0 "$ISSUER" "$HASH_2" "$CID_2" "$EXPIRY"
ok "Certificate #2 issued (Origin / Material #2)"

# Cert #3 — Sustainability on Material #3 (Refined Cobalt Lot)
log "Certificate #3 — Sustainability on Material #3 (Refined Cobalt Lot)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  3 2 "$ISSUER" "$HASH_3" "$CID_3" "$EXPIRY"
ok "Certificate #3 issued (Sustainability / Material #3)"

# Cert #4 — Quality on Material #4 (Battery Cell Array)
log "Certificate #4 — Quality on Material #4 (Battery Cell Array)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  4 1 "$ISSUER" "$HASH_4" "$CID_4" "$EXPIRY"
ok "Certificate #4 issued (Quality / Material #4)"

# Cert #5 — RMI on Material #5 (EV Battery Pack Mk1)
log "Certificate #5 — RMI on Material #5 (EV Battery Pack Mk1)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  5 5 "$ISSUER" "$HASH_5" "$CID_5" "$EXPIRY"
ok "Certificate #5 issued (RMI / Material #5)"

# Cert #6 — ConflictFree on Material #6 (Tantalum Ore Batch)
log "Certificate #6 — ConflictFree on Material #6 (Tantalum Ore Batch)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  6 7 "$ISSUER" "$HASH_6" "$CID_6" "$EXPIRY"
ok "Certificate #6 issued (ConflictFree / Material #6)"

# Cert #7 — ISO9001 on Material #8 (Gold Concentrate) → immediately REVOKED
log "Certificate #7 — ISO9001 on Material #8 (Gold Concentrate)..."
csend "$CERTIFIER_KEY" \
  "issueCertificate(uint256,uint8,string,string,string,uint256)" \
  8 3 "$ISSUER" "$HASH_7" "$CID_7" "$EXPIRY"
log "Revoking Certificate #7 — gold quality inspection failed (mercury contamination)..."
csend "$CERTIFIER_KEY" \
  "revokeCertificate(uint256,string)" \
  7 "Mercury contamination detected during independent assay — batch DMD-2026-G01 fails ISO 9001:2015 clause 8.4"
ok "Certificate #7 issued then REVOKED (ISO9001 / Material #8 — contaminated gold)"

# ─────────────────────────────────────────────────────────────────────────────
# Trigger MongoDB sync (best-effort — Next.js may not be running yet)
# ─────────────────────────────────────────────────────────────────────────────

echo ""
log "Triggering MongoDB index sync..."
if curl -sf --max-time 60 "$WEB_URL/api/sync" -o /dev/null 2>&1; then
  ok "MongoDB sync triggered via /api/sync"
else
  log "(Next.js not running yet — open the app and the sync runs on startup)"
fi

# ─────────────────────────────────────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────────────────────────────────────

echo ""
echo "══════════════════════════════════════════════════════"
echo "  SEED COMPLETE — 1-month simulation"
echo "══════════════════════════════════════════════════════"
echo ""
echo "  Actors (6 — all approved):"
echo "    Extractor    Example Mining Co.         0x7099..."
echo "    Smelter      Example Smelting Works     0x3C44..."
echo "    Manufacturer Example Battery Cells      0x90F7..."
echo "    OEM          Example Electronics        0x15d3..."
echo "    Distributor  Example Distribution       0x976E..."
echo "    Certifier    Example Certification Body 0x9965..."
echo ""
echo "  Materials (10 — Cytoscape graph ready):"
echo "    #1   Cobalt Ore Batch A        500 kg    [Extractor → Smelter, delivered]"
echo "    #2   Cobalt Ore Batch B        280 kg    [Extractor → Smelter, delivered]"
echo "    #3   Refined Cobalt Lot        750 kg    [Smelter {#1,#2} → Manufacturer]"
echo "    #4   Battery Cell Array       2000 units [Manufacturer {#3} → OEM]"
echo "    #5   EV Battery Pack Mk1       150 units [OEM {#4} → Distributor  DELIVERED]"
echo "    #6   Tantalum Ore Batch        200 kg    [Extractor → Smelter, delivered]"
echo "    #7   Refined Tantalum Lot      185 kg    [Smelter {#6} → Manufacturer  PENDING]"
echo "    #8   Gold Concentrate           45 kg    [Extractor — transfer REJECTED+PENDING]"
echo "    #9   Coltan Ore Sample          80 kg    [Extractor — just created]"
echo "    #10  Solid State Battery Mod.  600 units [Manufacturer {#3} → OEM  QC/PENDING]"
echo ""
echo "  Cytoscape graph shape:"
echo "    #1 ──┐"
echo "         ├──► #3 ──► #4 ──► #5  (full cobalt chain delivered)"
echo "    #2 ──┘     └──► #10        (Y-branch: second product from #3)"
echo "    #6 ──► #7                   (tantalum, mid-chain)"
echo "    #8                          (gold, blocked)"
echo "    #9                          (coltan, new)"
echo ""
echo "  Transfers (10 total):"
echo "    T1   Mat #1  Extractor → Smelter       ACCEPTED"
echo "    T2   Mat #2  Extractor → Smelter       ACCEPTED"
echo "    T3   Mat #3  Smelter → Manufacturer    ACCEPTED"
echo "    T4   Mat #4  Manufacturer → OEM        ACCEPTED"
echo "    T5   Mat #5  OEM → Distributor         ACCEPTED  (status: Delivered)"
echo "    T6   Mat #6  Extractor → Smelter       ACCEPTED"
echo "    T7   Mat #7  Smelter → Manufacturer    PENDING   ← accept live (demo)"
echo "    T8   Mat #8  Extractor → Smelter       REJECTED  (mercury contamination)"
echo "    T9   Mat #8  Extractor → Smelter       PENDING   (re-submission)"
echo "    T10  Mat #10 Manufacturer → OEM        PENDING   ← accept live (demo)"
echo ""
echo "  Certificates (7 total):"
echo "    #1   ConflictFree   Material #1   valid   (Cobalt Ore A)"
echo "    #2   Origin         Material #2   valid   (Cobalt Ore B)"
echo "    #3   Sustainability Material #3   valid   (Refined Cobalt Lot)"
echo "    #4   Quality        Material #4   valid   (Battery Cell Array)"
echo "    #5   RMI            Material #5   valid   (EV Battery Pack)"
echo "    #6   ConflictFree   Material #6   valid   (Tantalum Ore)"
echo "    #7   ISO9001        Material #8   REVOKED (contaminated gold batch)"
echo ""
echo "  Live demo opportunities:"
echo "    1. Accept Transfer #7 as Manufacturer (MetaMask: 0x90F7...)"
echo "    2. Accept Transfer #10 as OEM (MetaMask: 0x15d3...)"
echo "    3. Register Auditor (account #7: 0x14dC...) — shows actor approval flow"
echo ""
echo "  Next:"
echo "    cd web && npm run dev"
echo "    Open $WEB_URL"
echo "    Switch accounts in MetaMask to explore each actor's perspective"
echo ""
