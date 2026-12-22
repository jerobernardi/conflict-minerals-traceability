# AGENT-FRONTEND — Stable Context (extracted from CLAUDE.md)
# Load this file instead of re-reading the full CLAUDE.md each session.

---

## Domain Vocabulary (§2)

### Actor Roles → `ActorRole` enum
| Value | Name | Real-world |
|---|---|---|
| 0 | None | — |
| 1 | Extractor | Artisanal cobalt mine, DRC |
| 2 | Smelter | Umicore, Freeport Cobalt |
| 3 | Manufacturer | Battery cell maker, chip fab |
| 4 | OEM | Apple, Samsung, Dell |
| 5 | Distributor | Arrow Electronics, Ingram Micro |
| 6 | Certifier | RMI (Responsible Minerals Initiative) |
| 7 | Auditor | ITSCI auditor, third-party inspector |
| Admin | — | Contract deployer |

### Material Terms
- **Mineral batch** — raw extracted ore; **Refined lot** — smelter output
- **Component** — manufactured part (battery cell, PCB); **Assembly** — final product
- **Derived material** — created from parent materials; **Parent IDs** — source material IDs

### Certificate Terms
- **Document hash** — SHA-256 of PDF; **IPFS CID** — Pinata CID `ipfs://Qm...`
- **Certificate types:** Origin / Quality / Sustainability / ISO9001 / ISO14001 / RMI / ITSCI / ConflictFree
- **Revocation** — marking invalid with a reason string

### Process Terms
- **Process types:** Extraction / Smelting / Refining / ComponentFabrication / Assembly / QualityCheck
- **Plant** — facility address; **Waste/Merma** — inputQty − outputQty

---

## Frontend Stack (§4)

| Layer | Choice | Notes |
|---|---|---|
| Runtime | Node.js v20 | — |
| Framework | Next.js 16.1.7 (App Router) | not v15 |
| Language | TypeScript strict (`"strict": true`) | no `any`, no `@ts-ignore` |
| Styling | Tailwind CSS + Shadcn UI | from `@/components/ui/` |
| Web3 | ethers.js **v6** | not v5 |
| Wallet | MetaMask via `window.ethereum` | — |
| Graph | Cytoscape.js + `cytoscape-dagre` | — |
| State | React Context API | no Redux, no Zustand |
| DB/ORM | MongoDB + Mongoose | server-side only |
| IPFS | Pinata SDK | store `ipfs://CID` + SHA-256 |

---

## Resolved Decisions

| # | Rule |
|---|---|
| D1 | **Toast:** use `sonner`. Import `Toaster` from `@/components/ui/sonner`. Never `toast`. |
| D2 | **Forms:** `react-hook-form` + `@hookform/resolvers` + `zod`. Schema per form. No uncontrolled forms. |
| D3 | **Next.js:** 16.1.7. App Router patterns from v15 docs are valid. |
| D4 | **Strict tsconfig conflicts:** fix the generated file only — never relax tsconfig. |
| D5 | **ethers v6 calls:** `contract.getFunction('methodName')(args)` — not `contract.methodName(args)`. Direct property access fails under strictNullChecks. |
| D6 | **Type scaffolding:** types file created BEFORE application file. All types in `web/src/types/`. No inline types in app files. |
| D7 | **Const enum in MongoDB updates:** use numeric literals with a comment: `// CertificateStatus.Revoked = 2` |

---

## Type File Structure (D6)

```
web/src/types/
├── index.ts           ← re-exports everything
├── context/           ← context value interfaces
├── hooks/             ← hook return type interfaces
├── api/               ← API response types
├── components/        ← component prop interfaces
└── global.d.ts        ← window.ethereum declaration
```

- All types imported from `@/types` — never local relative imports for types
- `index.ts` re-exports all sub-module types
- Create types file FIRST, then the component/hook/page file

---

## Agent-Frontend Rules (§6)

- TypeScript strict — no `any`, no `@ts-ignore`
- ethers.js v6 only: `BrowserProvider`, `Contract`, `formatUnits`
- Shadcn from `@/components/ui/` — never rewrite what Shadcn provides
- All blockchain reads → `useContract` hook — never instantiate Contract in components
- MongoDB reads → `/api/` routes only — never import mongoose in client components
- Every blockchain call: handle **loading / success / error** states
- Every protected page: handle **wallet not connected** state
- No hardcoded contract addresses — read from `@/contracts/config`

---

## Verified Import Paths

```typescript
import { CONTRACT_CONFIG } from "@/contracts/config";
import type { IMaterial, IProcess, ICertificate, IActor, ITransfer,
  IFullTraceabilityResult, IVerifyCertificateResult,
  ActorRole, MaterialStatus, CertificateType, CertificateStatus, TransferStatus
} from "@/types";
import { ethers, type Signer, type Provider,
  type ContractTransactionReceipt } from "ethers";
import { Toaster } from "@/components/ui/sonner";
// Forms:
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
```

## Contract Interaction Pattern (lib/contract.ts)

```typescript
// READ — Provider
const contract = getContract(provider);
const raw = await contract.getFunction("getMaterial")(materialId);

// WRITE — Signer
const contract = getContract(signer);
const tx = await contract.getFunction("registerActor")(name, role, location);
const receipt = await tx.wait(); // ContractTransactionReceipt | null

// uint256 → BigInt (never Number for large values)
id: BigInt(raw.id)
```

---

## Environment Variables (§11) — Client-safe only

```bash
NEXT_PUBLIC_CONTRACT_ADDRESS=0x...
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_RPC_URL=http://localhost:8545
NEXT_PUBLIC_ADMIN_ADDRESS=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
# Server-side only (no NEXT_PUBLIC_):
MONGODB_URI=mongodb://localhost:27017/electronics-traceability
PINATA_API_KEY=...  PINATA_SECRET_KEY=...  PINATA_GATEWAY=...
```

---

## Out of Scope for Frontend (§12)

- Redux / Zustand — Context only
- ethers.js v5 — v6 only
- WebSocket event indexing — use polling (`/api/sync` + `queryFilter()`)
- Any backend framework other than Next.js Route Handlers
- ERC-20 / ERC-721 — custom structs only
- E2E tests (Playwright/Cypress) — unit tests only

---

## Repository Paths

```
web/src/
├── app/           ← pages + API routes
├── components/    ← React components (ui/ = Shadcn, domain components alongside)
├── hooks/         ← useWallet, useContract, useActorRole, ...
├── lib/           ← contract.ts, mongodb.ts, utils.ts
├── models/        ← Mongoose models (server-side only)
├── types/         ← all interfaces/types (see D6)
└── contracts/     ← config.ts (address + ABI)
```
