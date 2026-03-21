<!-- CHANGELOG
2026-03-21 agent-scribe: added DECISION 7 — const enum erasure in update paths; mandates numeric literals instead of const enum references in MongoDB update operations and runtime object construction to avoid undefined values from TypeScript compile-time erasure; requires a mapping comment at each usage site
2026-03-21 agent-scribe: added DECISION 6 — type file structure mirrored scaffolding rule; mandates that all interfaces, type aliases, and global declarations live in web/src/types/ sub-directories mirrored to the app structure, with no inline type definitions permitted in application files; applies from Phase 3 onward
2026-03-18 agent-scribe: added DECISION 5 — ethers v6 strict mode contract calls; documents that `contract.getFunction('methodName')(args)` must be used instead of `contract.methodName(args)` due to TypeScript strict mode rejecting direct property access on the Contract type
2026-03-17 agent-scribe: updated Frontend section — Next.js version string changed from "15" to "16.x" to reflect resolved npm version (16.1.7); added "Resolved Decisions" subsection documenting four breaking-change decisions from Session 6 (toast→sonner, form removal, Next.js version lock, strict tsconfig + generated file fix policy)
-->
# CLAUDE.md — Master Project Context
# Electronics Supply Chain Traceability Platform
# TFM 3: Trazabilidad Industrial y Certificaciones con Blockchain

> This file is the single source of truth for every agent working on this project.
> Read it completely before writing any code, creating any file, or making any architectural decision.
> If something in a task prompt contradicts this file, follow this file and flag the contradiction.

---

## 1. Project Identity

**What we are building:**
A decentralized platform for tracing conflict minerals through the electronics supply chain.
It records the journey of raw materials (cobalt, coltan, tantalum, gold) from extraction through
industrial transformation to final product assembly, with on-chain certificate verification at
each stage.

**The problem it solves:**
Certification fraud and opaque sourcing in the electronics industry. Companies like Apple, Samsung,
and Intel are legally required (EU Conflict Minerals Regulation 2021) to prove their minerals are
conflict-free, but current verification is paper-based, slow, and easy to falsify. Our platform
anchors certificates on-chain so any actor can verify authenticity without trusting a central authority.

**Reference project (inspiration, not to copy):** TimberChain — adapted to electronics/minerals domain.

**Academic context:** Máster en Blockchain — Trabajo Final de Máster (TFM 3).
Solo project by Jeronimo. Individual deliverable.

---

## 2. Domain Vocabulary

Always use these exact terms in code, comments, variable names, and documentation.
Never use generic terms like "user", "item", or "product" when a domain term exists.

### Actor Roles (maps to `ActorRole` enum)

| Term | Definition | Real-world example |
|---|---|---|
| **Extractor** | Mines raw minerals from the earth | Artisanal cobalt mine, DRC |
| **Smelter** | Refines raw ore into pure metal | Umicore, Freeport Cobalt |
| **Manufacturer** | Produces components from refined metal | Battery cell maker, chip fab |
| **OEM** | Assembles final electronic product | Apple, Samsung, Dell |
| **Distributor** | Moves finished products to market | Arrow Electronics, Ingram Micro |
| **Certifier** | Issues compliance certificates | RMI (Responsible Minerals Initiative) |
| **Auditor** | Verifies and reviews existing records | ITSCI auditor, third-party inspector |
| **Admin** | Manages the platform, approves actors | Contract deployer |

### Material Terms (maps to `Material` struct)

| Term | Definition |
|---|---|
| **Mineral batch** | A quantity of raw extracted ore (e.g., "500kg cobalt ore, Kolwezi") |
| **Refined lot** | Output of a smelting process |
| **Component** | Manufactured part (battery cell, capacitor, PCB) |
| **Assembly** | Final product or sub-assembly |
| **Derived material** | Any material created from one or more parent materials |
| **Parent IDs** | The source materials a derived material was created from |

### Certificate Terms (maps to `Certificate` struct)

| Term | Definition |
|---|---|
| **Document hash** | SHA-256 hash of the original PDF certificate file |
| **IPFS CID** | Content identifier from Pinata — permanent reference to the PDF |
| **Certificate type** | Origin / Quality / Sustainability / ISO9001 / ISO14001 / RMI / ITSCI / ConflictFree |
| **Issuer** | The Certifier actor who emitted the certificate |
| **Revocation** | Marking a certificate as no longer valid, with a reason string |

### Process Terms (maps to `Process` struct)

| Term | Definition |
|---|---|
| **Process type** | Extraction / Smelting / Refining / ComponentFabrication / Assembly / QualityCheck |
| **Plant** | The facility where the process occurred (identified by address) |
| **Input quantity** | Material quantity entering the process |
| **Output quantity** | Material quantity exiting (always ≤ input due to losses) |
| **Waste/Merma** | The difference between input and output quantity |

---

## 3. Repository Structure

```
electronics-supply-chain-tfm/
├── CLAUDE.md                        # This file — read first, always
├── IA.md                            # AI usage log — maintained by agent-scribe
├── README.md                        # Public-facing project documentation
├── .gitignore
├── LICENSE                          # MIT
│
├── sc/                              # Smart Contracts (Foundry)
│   ├── foundry.toml
│   ├── src/
│   │   └── IndustrialTraceability.sol   # Main contract
│   ├── script/
│   │   └── Deploy.s.sol
│   └── test/
│       └── IndustrialTraceability.t.sol
│
├── web/                             # Frontend + API (Next.js)
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   ├── next.config.ts
│   ├── .env.local.example
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── dashboard/
│       │   ├── materials/
│       │   │   ├── page.tsx
│       │   │   ├── create/
│       │   │   └── [id]/
│       │   ├── certificates/
│       │   ├── transfers/
│       │   ├── trace/
│       │   │   └── [materialId]/    # Cytoscape graph view
│       │   ├── admin/
│       │   │   └── actors/
│       │   ├── profile/
│       │   └── api/                 # Next.js route handlers (our "backend")
│       │       ├── sync/            # Blockchain event indexer (Approach A)
│       │       ├── materials/
│       │       ├── certificates/
│       │       ├── actors/
│       │       └── upload/          # IPFS upload via Pinata
│       ├── components/
│       │   ├── ui/                  # Shadcn components (never modify directly)
│       │   ├── layout/              # Header, Sidebar, etc.
│       │   ├── materials/
│       │   ├── certificates/
│       │   ├── trace/               # Cytoscape graph components
│       │   └── shared/
│       ├── contexts/
│       │   └── Web3Context.tsx      # MetaMask + ethers.js v6 provider
│       ├── hooks/
│       │   ├── useWallet.ts
│       │   ├── useContract.ts
│       │   └── useActorRole.ts
│       ├── lib/
│       │   ├── contract.ts          # ethers.js contract instance factory
│       │   ├── mongodb.ts           # MongoDB singleton connection
│       │   ├── pinata.ts            # IPFS upload client
│       │   └── hash.ts              # SHA-256 document hashing utility
│       ├── contracts/
│       │   ├── abi.ts               # ABI exported from Foundry build
│       │   └── config.ts            # Contract address + network config
│       ├── models/                  # MongoDB Mongoose schemas
│       │   ├── Material.ts
│       │   ├── Certificate.ts
│       │   ├── Process.ts
│       │   └── Actor.ts
│       └── types/
│           └── index.ts             # Shared TypeScript types
│
├── mcp/                             # MCP Server wrapping Foundry CLI
│   ├── package.json
│   ├── tsconfig.json
│   ├── README.md                    # MCP usage documentation
│   └── src/
│       ├── index.ts                 # MCP server entry point
│       ├── tools/
│       │   ├── forge.ts             # forge build, test, coverage, script tools
│       │   ├── anvil.ts             # anvil start, stop, status, reset tools
│       │   └── cast.ts              # cast call, send, balance, logs tools
│       └── utils/
│           ├── exec.ts              # Shell command executor with streaming output
│           └── config.ts            # RPC URL, private key, contract address config
│
├── docs/
│   ├── arquitectura.md              # Mermaid architecture diagram
│   ├── flujo-datos.md               # Mermaid data flow diagram
│   └── manual-usuario.md
│
└── screenshots/                     # Minimum 5 PNG screenshots for submission
```

---

## 4. Technology Stack — Locked Versions

Never suggest alternatives to these unless explicitly asked. Never install packages
that conflict with these choices.

### Smart Contracts
- **Language:** Solidity `^0.8.20`
- **Framework:** Foundry (forge + cast + anvil) — full suite, no Hardhat
- **Local node:** Anvil on `http://localhost:8545`, Chain ID `31337`
- **Standards:** OpenZeppelin contracts where applicable (AccessControl, Ownable)
- **Style:** NatSpec comments on every public function, no exceptions

### Frontend
- **Runtime:** Node.js v20
- **Framework:** Next.js 16.x (App Router)
- **Language:** TypeScript — strict mode, `"strict": true` in tsconfig. No `any` types.
- **Styling:** Tailwind CSS + Shadcn UI component library
- **Web3:** ethers.js v6 — not v5. APIs differ significantly.
- **Wallet:** MetaMask via `window.ethereum`
- **Graph visualization:** Cytoscape.js + `cytoscape-dagre` layout extension
- **State:** React Context API (no Redux, no Zustand unless explicitly added)

### Resolved Decisions (recorded 2026-03-17)

**DECISION 1 — Toast replacement:**
The `toast` component is deprecated in Shadcn 4.x and will error on install.
Use `sonner` instead. Import `Toaster` from `@/components/ui/sonner`.
Never reference `toast` in any future component.

**DECISION 2 — Form handling:**
The Shadcn `form` component is removed in 4.x.
All forms use `react-hook-form` + `@hookform/resolvers` + `zod` directly.
Define a zod schema for every form. No uncontrolled forms.

**DECISION 3 — Next.js version:**
Resolved version is 16.1.7 (not 15). App Router API is identical.
All Next.js 15 patterns in this file remain valid.
Version reference updated from "Next.js 15" to "Next.js 16.x" above.

**DECISION 4 — Strict tsconfig and generated files:**
`exactOptionalPropertyTypes` may conflict with third-party generated files.
When a Shadcn or library-generated file conflicts with the strict tsconfig,
apply a targeted fix to that specific file only.
Never relax the tsconfig to accommodate library output.

**DECISION 5 — ethers v6 strict mode contract calls:**
Use `contract.getFunction('methodName')(args)` — not `contract.methodName(args)`.
TypeScript strict mode rejects direct property access on the `Contract` type.
This pattern is used throughout `web/src/lib/contract.ts` and must be
followed in any future contract interaction code.

**DECISION 6 — Type file structure — mirrored scaffolding rule:**
Every interface, type alias, and global declaration lives in `web/src/types/` mirroring the app structure:

```
web/src/types/
├── index.ts           ← domain types, re-exports everything
├── context/           ← context value interfaces
├── hooks/             ← hook return type interfaces
├── api/               ← API response types
├── components/        ← component prop interfaces
└── global.d.ts        ← global declarations (window.ethereum)
```

Rules:
- No inline interface or type definitions in application files
- No inline global declarations in application files
- All types imported exclusively from `@/types`
- `index.ts` re-exports all sub-module types
- Agent-frontend must create the types file before the application file for every new interface introduced

This rule applies to every step from Step 3 onward.

**DECISION 7 — Const enum erasure in update paths:**
When writing numeric enum values into MongoDB update operations
or any runtime object construction, use numeric literals (0, 1, 2)
rather than const enum references. TypeScript const enums are erased
at compile time — cross-module references in non-inlined contexts
can produce undefined at runtime. Document the mapping in a comment:
```typescript
// CertificateStatus.Revoked = 2
await CertificateModel.updateOne({ id }, { status: 2 });
```

### Database & Storage
- **Database:** MongoDB with Mongoose ODM
- **Connection pattern:** Singleton in `web/src/lib/mongodb.ts` — prevents connection
  exhaustion during Next.js hot reload
- **Indexing strategy:** Approach A — polling via `/api/sync` route using
  `contract.queryFilter()`, triggered on app startup + manual refresh
- **IPFS:** Pinata SDK for document upload. Store `ipfs://CID` + SHA-256 hash together.

### AI Documentation
- **Log file:** `IA.md` at project root
- **Updated by:** agent-scribe after every meaningful work session
- **Format:** Structured log (see Section 7)

---

## 5. Smart Contract Specification

**File:** `sc/src/IndustrialTraceability.sol`

### Enums

```solidity
enum MaterialStatus { Created, InTransit, Processing, QualityCheck, Finished, Delivered }
enum ActorRole { None, Extractor, Smelter, Manufacturer, OEM, Distributor, Certifier, Auditor }
enum CertificateType { Origin, Quality, Sustainability, ISO9001, ISO14001, RMI, ITSCI, ConflictFree }
enum CertificateStatus { Valid, Expired, Revoked }
enum TransferStatus { Pending, Accepted, Rejected }
```

### Core Structs

```solidity
struct Material {
    uint256 id;
    address creator;
    string mineralType;        // "Cobalt", "Coltan", "Tantalum", "Gold"
    string origin;             // Mine location / facility name
    uint256 quantity;
    string unit;               // "kg", "tons", "g"
    uint256 dateCreated;
    MaterialStatus status;
    uint256[] parentIds;       // Source materials (empty for raw extraction)
    uint256[] certificateIds;
    uint256[] processIds;
}

struct Process {
    uint256 id;
    uint256 materialId;
    string processType;        // "Extraction", "Smelting", "Refining", etc.
    address plant;
    string plantLocation;
    uint256 timestamp;
    uint256 inputQuantity;
    uint256 outputQuantity;    // <= inputQuantity (waste is the difference)
    string metadata;           // JSON string for additional process details
}

struct Certificate {
    uint256 id;
    uint256 materialId;
    CertificateType certificateType;
    string issuer;             // "RMI", "ITSCI", issuing organization name
    address issuerAddress;
    string documentHash;       // SHA-256 of the PDF
    uint256 issuedDate;
    uint256 expiryDate;
    CertificateStatus status;
    string ipfsCID;            // Pinata CID — format: "ipfs://Qm..."
}

struct Actor {
    address actorAddress;
    string name;
    ActorRole role;
    string location;
    bool isActive;
    bool isCertifiedIssuer;    // Can issue certificates on-chain
}

struct Transfer {
    uint256 id;
    address from;
    address to;
    uint256 materialId;
    uint256 quantity;
    uint256 dateCreated;
    TransferStatus status;
}
```

### Required Events (minimum — can add more)
```solidity
event MaterialCreated(uint256 indexed materialId, address indexed creator, string mineralType, string origin);
event DerivedMaterialCreated(uint256 indexed newMaterialId, uint256[] parentIds);
event ProcessRecorded(uint256 indexed processId, uint256 indexed materialId, string processType, address plant);
event MaterialStatusChanged(uint256 indexed materialId, MaterialStatus newStatus);
event MaterialTransferred(uint256 indexed materialId, address indexed from, address indexed to);
event CertificateIssued(uint256 indexed certificateId, uint256 indexed materialId, CertificateType certType, address issuer);
event CertificateRevoked(uint256 indexed certificateId, string reason);
event ActorRegistered(address indexed actorAddress, string name, ActorRole role);
event ActorDeactivated(address indexed actorAddress);
event TransferRequested(uint256 indexed transferId, address indexed from, address indexed to, uint256 materialId);
event TransferAccepted(uint256 indexed transferId);
event TransferRejected(uint256 indexed transferId);
```

### Required Functions
```solidity
// Actor management
function registerActor(string memory _name, ActorRole _role, string memory _location) external;
function certifyIssuer(address _issuerAddress) external;   // onlyAdmin
function deactivateActor(address _actorAddress) external;  // onlyAdmin
function getActor(address _actorAddress) external view returns (Actor memory);

// Material management
function createMaterial(string memory _mineralType, string memory _origin, uint256 _quantity, string memory _unit) external returns (uint256);
function createDerivedMaterial(string memory _mineralType, uint256[] memory _parentIds, uint256 _quantity, string memory _unit) external returns (uint256);
function updateMaterialStatus(uint256 _materialId, MaterialStatus _newStatus) external;
function getMaterial(uint256 _materialId) external view returns (Material memory);

// Process recording
function recordProcess(uint256 _materialId, string memory _processType, string memory _plantLocation, uint256 _inputQty, uint256 _outputQty, string memory _metadata) external returns (uint256);
function getMaterialProcesses(uint256 _materialId) external view returns (Process[] memory);

// Transfers
function requestTransfer(uint256 _materialId, address _to, uint256 _quantity) external returns (uint256);
function acceptTransfer(uint256 _transferId) external;
function rejectTransfer(uint256 _transferId) external;

// Certificates
function issueCertificate(uint256 _materialId, CertificateType _certType, string memory _issuer, string memory _docHash, string memory _ipfsCID, uint256 _expiryDate) external returns (uint256);
function revokeCertificate(uint256 _certificateId, string memory _reason) external;
function verifyCertificate(uint256 _certificateId) external view returns (bool isValid, CertificateStatus status);
function getMaterialCertificates(uint256 _materialId) external view returns (Certificate[] memory);

// Traceability
function getFullTraceability(uint256 _materialId) external view returns (uint256[] memory ancestors, Process[] memory processHistory, Certificate[] memory certs);
function verifyOriginChain(uint256 _materialId) external view returns (bool);
```

---

## 6. Sub-Agent Definitions

This project uses specialized agents. Each agent has a strict scope.
Invoke the right agent for the right task. Do not ask one agent to do another's job.

### agent-solidity
**Scope:** Write and modify Solidity contracts only (`sc/src/`, `sc/script/`)
**Context to always load:** Section 2 (domain vocabulary), Section 5 (contract spec)
**Rules:**
- NatSpec on every public/external function — `@notice`, `@param`, `@return`
- Custom errors over `require` strings (gas efficiency)
- `external` over `public` for functions not called internally
- No floating pragma — always `pragma solidity ^0.8.20;`
- Follow checks-effects-interactions pattern on every state-changing function
- Never introduce a dependency not listed in Section 4
- After every change: verify `forge build` passes before considering work done

### agent-tests
**Scope:** Write Forge test files (`sc/test/`) AND frontend unit tests (`web/src/**/__tests__/`, `web/src/**/*.test.ts`, `web/src/**/*.test.tsx`)
**Context to always load:** Section 2 (domain vocabulary), Section 4 (stack), Section 5 (full function list)

#### Solidity / Forge tests (`sc/test/`)
- Every test function follows: Arrange → Act → Assert structure
- Name tests descriptively: `test_RevertWhen_UnregisteredActorCreatesMaterial()`
- Use Foundry cheatcodes (`vm.prank`, `vm.expectRevert`, `vm.warp`) correctly
- Test every `require`/custom error path — not just happy paths
- Fuzz test quantity-related functions with `uint256 quantity` parameters
- Never import frontend code or ethers.js — pure Solidity testing environment
- Coverage target: all public/external functions, all revert conditions from spec

#### Frontend unit tests (`web/src/`)
- **Framework:** Vitest + React Testing Library — never Jest unless already present in `package.json`
- **Mocking:** Mock `window.ethereum`, ethers.js contract calls, and `fetch` (for API routes) at the module boundary — never hit a real node or real MongoDB
- **What to test:**
  - Hooks (`useWallet`, `useContract`, `useActorRole`) — render via `renderHook`, mock provider responses
  - Utility functions in `lib/` — pure unit tests, no DOM
  - API route handlers (`web/src/app/api/**`) — mock MongoDB models and test request/response shapes
  - Key UI flows (actor registration form, material creation form) — assert on user-visible state changes
- **What NOT to test:** Shadcn primitives, Next.js internals, Tailwind classes
- TypeScript strict mode — no `any`, no `@ts-ignore` in test files
- Co-locate test files with the module under test: `hooks/useWallet.test.ts` lives next to `hooks/useWallet.ts`
- Run `npm run test` (or `npx vitest run`) from `web/` to verify all tests pass before considering work done

### agent-frontend
**Scope:** Write Next.js pages, components, hooks, contexts, API routes (`web/src/`)
**Context to always load:** Section 2 (domain vocabulary), Section 4 (stack), Section 5 (ABI)
**Rules:**
- TypeScript strict mode — no `any`, no `@ts-ignore`
- ethers.js v6 API only — `BrowserProvider`, `Contract`, `formatUnits` (not v5 equivalents)
- Use Shadcn components from `@/components/ui/` — never rewrite what Shadcn provides
- All blockchain reads go through `useContract` hook — never instantiate Contract directly in components
- MongoDB reads only via `/api/` routes — never import mongoose in client components
- Handle three states for every blockchain call: loading, success, error
- Wallet not connected state must be handled on every protected page
- No hardcoded contract addresses — always read from `contracts/config.ts`

### agent-git
**Scope:** Git operations, pre-commit validation, branch management, commit authoring
**Never:** Write or modify application code. Never push without Jeronimo's explicit approval.
**Validation gates (all must pass before any commit):**
- `forge build` + `forge test` if `sc/` has changes
- `npm run build` + `npm run lint` if `web/` has changes
- `npm run build` if `mcp/` has changes
- Secret scan on all staged files — block on any private key pattern outside test fixtures
**Branch naming:** `{type}/{scope}-{description}` — e.g. `feature/sc-traceability-contract`
**Commit format:** Conventional Commits — `{type}({scope}): {description}` — see Section 8
**Never commits to main directly. Always waits for explicit approval before git commit.**

### agent-reviewer
**Scope:** Review code written by other agents. Read-only — produces a report, never edits files.
**Context to always load:** All sections of this file
**Checklist for contract reviews:**
- Reentrancy risks on any external call
- Access control on every state-changing function
- Integer overflow/underflow (Solidity 0.8.x protects against most, verify edge cases)
- Events emitted for every state change
- Custom errors defined for every revert condition
**Checklist for frontend reviews:**
- No private keys or sensitive values in client-side code
- `.env.local` variables prefixed correctly (`NEXT_PUBLIC_` only for client-safe values)
- Error boundaries around Cytoscape and blockchain-dependent components
- All async functions have try/catch

### agent-scribe
**Scope:** Maintain `IA.md`, update `CLAUDE.md` when decisions change, write `docs/` diagrams
**Never:** Write Solidity, TypeScript, or any functional code
**Triggers:** Invoked by Jeronimo at the end of each work session with a summary of what was built
**Output format:** See Section 7

---

## 7. IA.md Structure and Logging Protocol

`IA.md` must always contain these sections, updated progressively:

```markdown
# IA.md — AI Usage Log

## Tools Used
- Claude (claude.ai / Claude Code): [primary coding agent]
- Model: Claude Sonnet 4.5 / Claude Code
- Other tools: [add if used]

## Time Estimates

| Module | Estimated time without AI | Actual time with AI | Sessions |
|---|---|---|---|
| Smart contract | | | |
| Tests | | | |
| Frontend | | | |
| MCP | | | |
| Documentation | | | |

## Session Log

### Session [N] — [Date] — [Topic]
**What was built:** [brief description]
**AI first attempt quality:** [correct on first try / needed N iterations]
**Most common AI errors this session:**
- [error description and how it was corrected]
**Approximate duration:** [X hours]

## Error Pattern Analysis
[Aggregate analysis of recurring AI mistakes across all sessions]
[Updated after every 3-4 sessions]

## Chat References
[Links or filenames of exported AI chat logs]

## Retrospective Notes
[Final section — written at project completion]
```

---

## 8. Coding Conventions

### Git commits — Conventional Commits format, always:
```
feat(sc): add certificate revocation with reason string
fix(web): correct ethers v6 provider initialization
test(sc): add fuzz tests for material quantity bounds
docs: update architecture diagram with IPFS flow
chore: add MongoDB connection singleton
```

### TypeScript conventions
```typescript
// Types go in web/src/types/index.ts
// Enums mirror the Solidity enums exactly
export enum ActorRole {
  None = 0,
  Extractor = 1,
  Smelter = 2,
  Manufacturer = 3,
  OEM = 4,
  Distributor = 5,
  Certifier = 6,
  Auditor = 7,
}

// All contract interaction returns are typed — never `any`
// BigInt for all uint256 values from ethers v6 — never Number for large values
```

### Solidity conventions
```solidity
// Custom errors — not revert strings
error NotAuthorized(address caller, ActorRole required);
error MaterialNotFound(uint256 materialId);
error CertificateExpired(uint256 certificateId, uint256 expiryDate);

// Modifiers for repeated access patterns
modifier onlyAdmin() {
    if (msg.sender != admin) revert NotAuthorized(msg.sender, ActorRole.None);
    _;
}
modifier onlyActiveActor() { ... }
modifier onlyCertifiedIssuer() { ... }
```

---

## 11. Environment Variables

**`web/.env.local.example`** — commit this file, never commit `.env.local`

```bash
# Blockchain
NEXT_PUBLIC_CONTRACT_ADDRESS=0x...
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

---

## 10. MCP Server Specification

The MCP server is a **required academic deliverable** (not optional tooling).
It wraps the Foundry CLI (`forge`, `cast`, `anvil`) and exposes them as MCP tools
so Claude Code can interact with the local blockchain environment programmatically.

**File:** `mcp/src/index.ts`
**Protocol:** MCP (Model Context Protocol) over stdio transport
**Runtime:** Node.js v20, TypeScript strict mode

### Why This Exists

Without the MCP, every blockchain interaction during development requires the developer
to manually run CLI commands in a terminal. With it, Claude Code can call `forge test`,
deploy contracts, query on-chain state, and inspect transaction receipts directly during
an agentic coding session — closing the loop between writing code and verifying it works.

### Tool Inventory

#### Forge Tools (`mcp/src/tools/forge.ts`)

| Tool name | CLI equivalent | Description |
|---|---|---|
| `forge_build` | `forge build` | Compile contracts, return errors/warnings |
| `forge_test` | `forge test` | Run all tests, return pass/fail + traces |
| `forge_test_match` | `forge test --match-test <pattern>` | Run specific test(s) by name pattern |
| `forge_coverage` | `forge coverage` | Return coverage report per function |
| `forge_deploy` | `forge script script/Deploy.s.sol --broadcast` | Deploy contract to Anvil, return address |
| `forge_clean` | `forge clean` | Clear build artifacts |

#### Anvil Tools (`mcp/src/tools/anvil.ts`)

| Tool name | CLI equivalent | Description |
|---|---|---|
| `anvil_start` | `anvil` | Start local node, return RPC URL + accounts |
| `anvil_stop` | kill process | Stop running Anvil instance |
| `anvil_status` | health check | Check if Anvil is running and responsive |
| `anvil_reset` | `anvil --fork-block-number` reset | Reset chain state to block 0 |
| `anvil_accounts` | (parsed from startup output) | Return all funded test accounts + private keys |
| `anvil_mine` | `cast rpc anvil_mine` | Mine N empty blocks (useful for timestamp tests) |

#### Cast Tools (`mcp/src/tools/cast.ts`)

| Tool name | CLI equivalent | Description |
|---|---|---|
| `cast_call` | `cast call <addr> <sig> <args>` | Read-only contract call, return decoded result |
| `cast_send` | `cast send <addr> <sig> <args>` | Write transaction, return receipt |
| `cast_balance` | `cast balance <addr>` | Get ETH balance of address |
| `cast_logs` | `cast logs <addr>` | Fetch emitted events from contract |
| `cast_tx` | `cast tx <txhash>` | Inspect a transaction by hash |
| `cast_receipt` | `cast receipt <txhash>` | Get transaction receipt + status |
| `cast_block` | `cast block latest` | Get current block number and timestamp |

### MCP Server Architecture

```typescript
// Entry point pattern — mcp/src/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerForgeTools } from "./tools/forge.js";
import { registerAnvilTools } from "./tools/anvil.js";
import { registerCastTools } from "./tools/cast.js";

const server = new McpServer({
  name: "foundry-mcp",
  version: "1.0.0",
});

registerForgeTools(server);
registerAnvilTools(server);
registerCastTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
```

```typescript
// Tool registration pattern — mcp/src/tools/forge.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { exec } from "../utils/exec.js";

export function registerForgeTools(server: McpServer) {
  server.tool(
    "forge_build",
    "Compile all Solidity contracts. Returns compiler output including errors and warnings.",
    {},
    async () => {
      const result = await exec("forge build", { cwd: "../sc" });
      return { content: [{ type: "text", text: result.stdout + result.stderr }] };
    }
  );

  server.tool(
    "forge_test_match",
    "Run Forge tests matching a name pattern with verbose output.",
    { pattern: z.string().describe("Test function name pattern, e.g. 'testIssueCertificate'") },
    async ({ pattern }) => {
      const result = await exec(`forge test --match-test ${pattern} -vvv`, { cwd: "../sc" });
      return { content: [{ type: "text", text: result.stdout + result.stderr }] };
    }
  );
  // ... other tools
}
```

```typescript
// Executor utility — mcp/src/utils/exec.ts
import { spawn } from "child_process";

export async function exec(
  command: string,
  options: { cwd?: string; timeout?: number } = {}
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  // Streams stdout + stderr in real-time, resolves when process exits
  // Timeout default: 30 seconds (forge test can be slow)
}
```

### MCP Configuration for Claude Code

Add to your Claude Code MCP config (`~/.claude/mcp_config.json` or project-level):

```json
{
  "mcpServers": {
    "foundry-mcp": {
      "command": "node",
      "args": ["./mcp/dist/index.js"],
      "cwd": "/path/to/your/project"
    }
  }
}
```

### Agent-MCP Workflow

When `agent-solidity` or `agent-tests` finishes writing code, the standard workflow is:

1. Call `forge_build` — verify compilation before anything else
2. Call `forge_test` or `forge_test_match` — verify tests pass
3. If tests fail: read trace output, fix code, repeat from step 1
4. Call `forge_deploy` when contract is stable — capture the deployed address
5. Update `contracts/config.ts` with the new address

This loop replaces manual terminal switching during agentic sessions.

### MCP Package Dependencies

```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "zod": "^3.22.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/node": "^20.0.0"
  }
}
```

---

## 12. What Is Out of Scope

Do not implement, do not suggest, do not add complexity in these areas:

- Integration tests (e2e with Playwright or Cypress) — unit tests only
- Mainnet deployment — Anvil local only during development, Sepolia for final submission
- Real-time WebSocket event indexing (Approach B) — we use Approach A polling
- Hardhat — Foundry only
- ethers.js v5 — v6 only
- Redux or Zustand — React Context only
- Any backend framework other than Next.js Route Handlers
- Smart contract upgradeability (proxies) — not required for this scope
- Token standards (ERC-20, ERC-721) — custom structs as defined in Section 5

---

## 13. Development Phases

Work proceeds in this order. Do not start a phase before the previous one is complete.

**Phase 1 — MCP Server**
Wrap `forge`, `cast`, `anvil` CLI in MCP server → build → test each tool manually → wire into Claude Code → document in README

**Phase 2 — Smart Contract**
Write `IndustrialTraceability.sol` → write all tests → all tests pass via MCP tools → deploy to Anvil via MCP

**Phase 3 — Frontend Foundation**
Next.js setup → Web3Context → MetaMask connection → actor registration flow → admin approval flow

**Phase 4 — Core Features**
Material creation → process recording → transfers (request/accept/reject) → certificate issuance

**Phase 5 — Advanced Features**
IPFS upload via Pinata → Cytoscape traceability graph → MongoDB indexing via `/api/sync`

**Phase 6 — Polish & Submission**
Screenshots → Mermaid diagrams → README completion → IA.md retrospective → video recording

---

## 14. Key Anvil Test Accounts

These are Anvil's default deterministic accounts. Import into MetaMask for testing.

| Role | Address | Private Key |
|---|---|---|
| Admin | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| Extractor | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Smelter | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| Manufacturer | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | `0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6` |
| OEM | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` | `0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a` |
| Certifier | `0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc` | `0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba` |

> ⚠️ These are public test keys. Never use them on mainnet or with real funds.