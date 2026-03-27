# Electronics Supply Chain Traceability Platform

**TFM 3 — Trazabilidad Industrial y Certificaciones con Blockchain**
Máster en Blockchain · Solo project by Jeronimo Bernardi

A decentralized platform for tracing conflict minerals through the electronics supply chain. It records the journey of raw materials (cobalt, coltan, tantalum, gold) from extraction through smelting, manufacturing, and final assembly, with on-chain certificate verification at each stage.

---

## Problem it Solves

Companies like Apple, Samsung, and Intel are legally required under the **EU Conflict Minerals Regulation (2021/821)** to prove their sourced minerals are conflict-free. Current verification is paper-based, slow, and trivially falsifiable. This platform anchors compliance certificates on-chain so any actor can verify authenticity without trusting a central authority — eliminating the possibility of retroactive document fraud.

Minerals tracked: **Cobalt · Coltan · Tantalum · Gold**

---

## Reference Project

Inspired by [TimberChain](https://github.com/timberchain), a blockchain-based timber supply chain traceability system. This project adapts and extends that concept to the electronics/minerals domain with a significantly broader actor model, certificate lifecycle management, and a graph-based lineage visualizer.

---

## Technologies Used

| Layer | Technology | Version |
|---|---|---|
| Smart contracts | Solidity | `^0.8.20` |
| Contract framework | Foundry (forge + cast + anvil) | latest |
| Contract standards | OpenZeppelin AccessControl | latest |
| Frontend runtime | Node.js | v20 |
| Frontend framework | Next.js (App Router) | 16.x |
| Language | TypeScript (strict mode) | 5.x |
| Styling | Tailwind CSS + Shadcn UI | latest |
| Web3 library | ethers.js | v6 |
| Wallet | MetaMask (`window.ethereum`) | — |
| Graph visualization | Cytoscape.js + cytoscape-dagre | latest |
| Database | MongoDB + Mongoose ODM | latest |
| IPFS / file storage | Pinata SDK | latest |
| Local blockchain | Anvil | Chain ID `31337` |
| Testnet | Sepolia | Chain ID `11155111` |
| AI integration | MCP server (forge/cast/anvil) | custom |

---

## Architecture

See [`docs/arquitectura.md`](docs/arquitectura.md) for the full architecture diagram including:
- Smart contract layer and actor/material/certificate data model
- Next.js App Router structure with React Context state management
- MongoDB off-chain index via `/api/sync` polling
- Pinata IPFS integration for certificate PDF storage
- MCP server wiring Claude Code to the Foundry CLI

Data flow: [`docs/flujo-datos.md`](docs/flujo-datos.md)

---

## Installation & Configuration

### Prerequisites

- Node.js v20
- [Foundry](https://book.getfoundry.sh/getting-started/installation) (`curl -L https://foundry.paradigm.xyz | bash`)
- MongoDB running locally on port `27017`
- MetaMask browser extension

### 1. Clone the repository

```bash
git clone <repo-url>
cd conflict-minerals-traceability
```

### 2. Smart contracts

```bash
cd sc
forge install
forge build
forge test   # 78 tests should pass
```

### 3. Frontend

```bash
cd web
npm install
cp .env.local.example .env.local
# Fill in .env.local — see section below
```

### 4. MCP server

```bash
cd mcp
npm install
npm run build
```

### 5. Environment variables (`web/.env.local`)

```bash
# Blockchain
NEXT_PUBLIC_CONTRACT_ADDRESS=0x...        # filled after deploy
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_RPC_URL=http://localhost:8545

# MongoDB
MONGODB_URI=mongodb://localhost:27017/electronics-traceability

# Pinata (IPFS)
PINATA_API_KEY=your_key_here
PINATA_SECRET_KEY=your_secret_here
PINATA_GATEWAY=https://gateway.pinata.cloud

# Admin
NEXT_PUBLIC_ADMIN_ADDRESS=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```

### 6. Start local node and deploy

```bash
# Terminal 1 — start Anvil
anvil

# Terminal 2 — deploy contract
cd sc
forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast

# Copy the deployed address into web/.env.local → NEXT_PUBLIC_CONTRACT_ADDRESS
```

### 7. Start the frontend

```bash
cd web
npm run dev
# App available at http://localhost:3000
```

---

## Smart Contracts Deployed

| Network | Address | Explorer |
|---|---|---|
| Sepolia Testnet | `0x52Bc340e1C739CEC8B6cb943e58251DEd1D6Bd6a` | `https://sepolia.etherscan.io/address/0x52Bc340e1C739CEC8B6cb943e58251DEd1D6Bd6a` |
| Local (Anvil) | Set at runtime | — |

**Contract:** `IndustrialTraceability.sol`
- 23 public/external functions
- 14 events
- 22 custom errors (gas-efficient typed errors)
- 78 Forge tests passing

---

## Use Cases

### 1. Actor Registration & Approval
An actor (Extractor, Smelter, Manufacturer, OEM, Distributor, Certifier, or Auditor) registers on-chain. The Admin reviews and approves or rejects the registration. Only approved actors can perform supply chain operations.

### 2. Mineral Batch Creation
An approved Extractor creates a mineral batch on-chain, recording material type, quantity, origin location, and metadata CID. This creates the root node of the traceability DAG.

### 3. Process Recording
Actors record transformation processes (Smelting, Refining, ComponentFabrication, Assembly, QualityCheck) against input materials. Input/output quantities are recorded, with the difference representing waste/merma.

### 4. Material Transfer
Ownership of a material is transferred between supply chain actors. Each transfer is recorded as an immutable on-chain event.

### 5. Certificate Issuance & Verification
A Certifier uploads a compliance PDF to IPFS via Pinata, computing its SHA-256 hash. The certificate (type, document hash, IPFS CID, expiry) is recorded on-chain against a material. Any party can verify the certificate without contacting the issuer by recomputing the hash and querying the contract.

---

## Screenshots

Located in the project root:

| File | Description |
|---|---|
| `01-dashboard.png` | Main dashboard — supply chain overview |
| `02-actor-registration.png` | Actor registration form |
| `02-admin-actor-management.png` | Admin actor approval panel |
| `03-trace.png` | Cytoscape.js traceability DAG visualization |
| `05-certification.png` | Certificate issuance and verification flow |

---

## Technical Diagrams

- **Architecture:** [`docs/arquitectura.md`](docs/arquitectura.md) — system layers, component interactions, data flow
- **Data flow:** [`docs/flujo-datos.md`](docs/flujo-datos.md) — end-to-end lifecycle of a mineral from extraction to OEM assembly with certificate verification

---

## Demo Video

`[PENDING_RECORDING]`

---

## Innovations vs Base Skeleton

| Feature | Description |
|---|---|
| **Actor approval flow** | Three-state `ActorStatus` (Pending / Approved / Rejected) with on-chain admin approval gate — beyond a simple role assignment |
| **MCP server** | Custom MCP server wraps `forge`, `cast`, and `anvil` CLI as MCP tools, enabling Claude Code to compile, test, and deploy contracts programmatically. Required academic deliverable. |
| **Dual certificate anchoring** | SHA-256 hash of the PDF stored on-chain + IPFS CID via Pinata. Verifiable without trusting any off-chain store. |
| **Cytoscape.js DAG visualization** | Interactive directed acyclic graph of material ancestry using Cytoscape.js with `dagre` hierarchical layout. Nodes are clickable for detail inspection. |
| **MongoDB off-chain index** | `/api/sync` polling route uses `contract.queryFilter()` to index all on-chain events into MongoDB, enabling fast queries without scanning the chain at render time. |
| **22 typed custom errors** | All revert conditions use Solidity custom errors (`error NotAuthorized(address, ActorRole)`) instead of revert strings — lower gas cost, structured error decoding. |

---

## AI Tools Usage

- **Claude (claude.ai + Claude Code):** Primary development agent across all modules — smart contracts, tests, frontend, MCP server, and documentation.
- **MCP server integration:** The custom MCP server enabled Claude Code to call `forge build`, `forge test`, `cast call`, and `anvil` directly within the IDE context, closing the loop between code generation and contract verification.
- **Full session log:** See [`IA.md`](IA.md) for per-session breakdowns, error patterns, and time estimates.

---

## Author

**Jeronimo Bernardi**
TFM 3 — Trazabilidad Industrial y Certificaciones con Blockchain
Máster en Blockchain

---

## License

MIT
