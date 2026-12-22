# Demo Script — Electronics Supply Chain Traceability Platform

**Total runtime:** ~5 minutes | **Format:** screen recording + voiceover

---

## Before You Hit Record

```bash
bash setup.sh   # start Anvil + deploy contract
bash seed.sh    # populate demo data
cd web && npm run dev
```

Then open `http://localhost:3000` once to trigger the MongoDB sync.

- [ ] Anvil running, contract deployed
- [ ] seed.sh ran successfully (3 materials, 3 transfers, 2 certs on-chain)
- [ ] Next.js running at localhost:3000
- [ ] MongoDB running
- [ ] MetaMask: **7 accounts imported**, network set to Localhost 8545, Chain ID 31337
- [ ] Browser zoom at **110%**, bookmarks bar hidden, MetaMask window small in bottom-right corner

---

## MetaMask Accounts

| Label in MetaMask | Role | Address | Private Key |
|---|---|---|---|
| **Admin** | Admin | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| **Extractor** | Extractor | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| **Smelter** | Smelter | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| **Manufacturer** | Manufacturer | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | `0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6` |
| **OEM** | OEM | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` | `0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a` |
| **Certifier** | Certifier | `0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc` | `0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba` |
| **Distributor** *(fresh — registers live)* | — | `0x976EA74026E726554dB657fA54763abd0C3a0aa9` | `0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e` |

**Starting account:** Manufacturer

---

## What seed.sh Created (visible when the app opens)

| # | Entity | Detail |
|---|---|---|
| 5 | Actors | All registered and approved |
| 1 | Material #1 | Cobalt Ore Batch — 500 kg — Demo Mine A, DRC |
| 2 | Material #2 | Refined Cobalt Lot — 480 kg — derived from #1 |
| 3 | Material #3 | Battery Cell Array — 1,200 units — derived from #2 |
| 1 | Transfer #1 | Material #1: Extractor → Smelter — **Accepted** |
| 2 | Transfer #2 | Material #2: Smelter → Manufacturer — **Accepted** |
| 3 | Transfer #3 | Material #3: Manufacturer → OEM — **Pending** ← accept live |
| 1 | Certificate #1 | ConflictFree on Material #1 |
| 2 | Certificate #2 | Origin on Material #2 |

---

## Account Switch Order During Recording

```
Start : Manufacturer
0:20  → Manufacturer  dashboard + materials list
1:00  → Manufacturer  traceability graph (Material #3)
1:30  → Distributor   registration (fresh account)
2:00  → Admin         approve Distributor
2:15  → OEM           accept Transfer #3 + create Material #4
2:45  → Certifier     issue certificate on Material #4
3:15  → any           traceability graph for Material #4 (full chain)
4:15  → Admin         actor panel
4:40  → Manufacturer  closing shot (dashboard)
```

---

## [0:00–0:20] — Hook

> *"Since 2021, EU importers of tin, tantalum, tungsten and gold must carry out supply chain due
> diligence — Regulation (EU) 2017/821. Today this is done with paper certificates:
> easy to fake, impossible to audit. This platform anchors the entire supply chain on-chain,
> from a mine in the DRC to a finished product."*

**On screen:** `localhost:3000`, wallet connected as **Manufacturer** (Example Battery Cells), dashboard visible with seeded stats.

---

## [0:20–1:00] — The Populated Platform

> *"The platform already has a supply chain in progress — materials, transfers, certificates, all on-chain."*

**Account:** Manufacturer

1. Point to the stats cards (materials, transfers, certificates, actors)
2. Navigate to **Materials** page — show Material #1, #2, #3 in the list
3. Point to types, quantities, status badges

> *"Each row is an immutable on-chain record. Let me show you what the chain looks like visually."*

---

## [1:00–1:30] — Traceability Graph

> *"This is the core value of the platform."*

**Account:** Manufacturer

1. Click into **Material #2** (Refined Cobalt) → **Trace** tab
2. Cytoscape graph renders: Cobalt Ore #1 → Refined Cobalt #2
3. Click the **Cobalt Ore node** — tooltip: extractor address, 500 kg, ConflictFree certificate badge
4. Click the **Refined Cobalt node** — Smelter address, Antwerp, Belgium, 480 kg, Origin certificate badge

> *"Every node is a material, every edge is a transfer or derivation — signed by the actor's Ethereum wallet.
> Click any node and you see who handled it, when, and where."*

---

## [1:30–2:00] — Actor Registration (live, once)

> *"Every actor must register and be approved on-chain before they can touch any material."*

**Switch to: Distributor** (`0x976E...` — fresh, not yet registered)

1. Wallet connects — dashboard shows "Not registered" prompt
2. Navigate to registration form
3. Fill in:
   - Name: `Example Distribution`
   - Role: `Distributor`
   - Location: `Amsterdam, Netherlands`
4. Submit → MetaMask pops → confirm
5. Toast: *"Registration submitted — awaiting admin approval"*

> *"The actor is pending. No one assigned them a role — they requested it on-chain."*

---

## [2:00–2:15] — Admin Approval

**Switch to: Admin** (`0xf39F...`)

1. Navigate to **Admin → Actor Management**
2. Example Distribution visible in the **Pending** list
3. Click **Approve** → confirm transaction
4. Toast: *"Actor approved"*

> *"One admin signature. Example Distribution is now active and can participate in the supply chain."*

---

## [2:15–2:45] — OEM Accepts Transfer + Creates Assembly

> *"Back to the OEM — Example Electronics. They have a pending transfer waiting: 1,200 battery cells from the Manufacturer."*

**Switch to: OEM** (`0x15d3...`)

1. Navigate to **Transfers** — Transfer #3 visible (Pending, from Manufacturer, 1,200 units)
2. Click **Accept** → confirm → toast: *"Transfer accepted"*
3. Navigate to **Materials → Create Derived Material**
4. Fill in:
   - Parent material: **Battery Cell Array #3**
   - Mineral type: `Cobalt`
   - Quantity: `400` / unit: `units`
5. Submit → confirm → Material #4 created

> *"Material #4 is the final assembly — 400 phone battery modules — and it inherits provenance from everything below it."*

---

## [2:45–3:15] — Certificate Issuance

> *"Now Example Certification Body issues the ConflictFree certificate on the assembled product."*

**Switch to: Certifier** (`0x9965...`)

1. Navigate to **Certificates → Issue Certificate**
2. Fill in:
   - Material: **#4 (Phone Battery Module)**
   - Type: `ConflictFree`
   - Upload a sample PDF
3. Submit → IPFS upload + transaction confirm → toast: *"Certificate issued"*
4. Show the certificate row: IPFS link, SHA-256 hash, expiry, issuer

> *"The SHA-256 hash of the PDF is stored permanently on-chain. If the document is tampered with,
> the hash won't match. The IPFS link ensures the original is retrievable forever."*

---

## [3:15–4:15] — Full Traceability Graph

> *"Now let's look at the complete picture."*

**Switch to: OEM** (or any account — read-only)

1. Navigate to **Material #4** → **Trace** tab
2. Cytoscape graph renders — 4 nodes, 3 edges:
   - Demo Mine A → **Cobalt Ore #1** → **Refined Cobalt #2** → **Battery Cells #3** → **Phone Module #4**
3. Pan slowly across the graph — pause on each node
4. Click **Cobalt Ore #1**: actor address, 500 kg, ConflictFree ✓
5. Click **Phone Module #4**: OEM address, Shenzhen, ConflictFree ✓

> *"From a mine in the Democratic Republic of Congo to a phone battery module —
> every gram accounted for, every handoff cryptographically signed.
> Any buyer, regulator, or auditor can verify this in seconds. No trust required."*

---

## [4:15–4:40] — Admin Actor Panel

> *"From the admin side, you see the full actor registry — every participant, role, and status."*

**Switch to: Admin** (`0xf39F...`)

1. Navigate to **Admin → Actors**
2. Table shows 6 approved actors — including Example Distribution from the live demo
3. Point to Certifier row — `Certified Issuer: ✓`

> *"Example Distribution just joined — you saw that happen live, two minutes ago."*

---

## [4:40–5:00] — Closing

> *"Evidence for due diligence under Regulation (EU) 2017/821 — verifiable, immutable, decentralized.
> No spreadsheets, no faxed certificates, no central authority you have to trust.
> The chain speaks for itself."*

**On screen:** Manufacturer dashboard — Materials Received: 1, Active Materials: 2, Pending Transfers: 0 (all resolved after OEM accepted)

---

## Recording Tips

- Pause **1–2 seconds** after each MetaMask confirmation so viewers can read the toast
- Say the account name aloud when switching: *"Switching to the Certifier account..."*
- Keep MetaMask small in the bottom-right corner — never cover the main UI
- The Cytoscape graph takes 1–2 seconds to layout — let it settle before clicking nodes
- Have the sample PDF open in Finder before the Certifier section so you can attach it quickly
