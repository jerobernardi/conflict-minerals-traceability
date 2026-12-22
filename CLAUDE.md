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
Certification fraud and opaque sourcing in the electronics industry. Since 1 January 2021, EU
importers of tin, tantalum, tungsten and gold must carry out supply chain due diligence
(Regulation (EU) 2017/821; cobalt is not covered), but current verification is paper-based, slow, and easy to falsify. Our platform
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

- `sc/` — Foundry smart contracts (`src/IndustrialTraceability.sol`, `script/Deploy.s.sol`, `test/`)
- `web/` — Next.js app (`src/app/`, `src/components/`, `src/hooks/`, `src/lib/`, `src/models/`, `src/types/`, `src/contracts/`)
- `mcp/` — MCP server wrapping forge/cast/anvil (`src/tools/`, `src/utils/`)
- `docs/` — Architecture diagrams, contract spec, test accounts, phases
- `screenshots/` — Minimum 5 PNG screenshots for submission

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
Resolved version is 16.5.3 (not 15). App Router API is identical.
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
- **IPFS:** Pinata HTTP API for document upload (no SDK). Store `ipfs://CID` + SHA-256 hash together.

### AI Documentation
- **Log file:** `docs/ai-workflow/IA.md`
- **Updated by:** agent-scribe after every meaningful work session
- **Format:** Structured log (see Section 7)

---

## 5. Smart Contract Specification

Full enums, structs, events, and function signatures: see `docs/contract-spec.md`.

**File:** `sc/src/IndustrialTraceability.sol`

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
**Scope:** Maintain `docs/ai-workflow/IA.md`, update `CLAUDE.md` when decisions change, write `docs/` diagrams
**Never:** Write Solidity, TypeScript, or any functional code
**Triggers:** Invoked by Jeronimo at the end of each work session with a summary of what was built
**Output format:** See Section 7

---

## 7. IA.md Structure and Logging Protocol

`docs/ai-workflow/IA.md` must always contain these sections, updated progressively:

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
It wraps `forge`, `cast`, and `anvil` CLI tools and exposes them as MCP tools
so Claude Code can interact with the local blockchain environment programmatically.

**Full spec, tool inventory, and architecture:** see `mcp/README.md`

### Agent-MCP Workflow

When `agent-solidity` or `agent-tests` finishes writing code, the standard workflow is:

1. Call `forge_build` — verify compilation before anything else
2. Call `forge_test` or `forge_test_match` — verify tests pass
3. If tests fail: read trace output, fix code, repeat from step 1
4. Call `forge_deploy` when contract is stable — capture the deployed address
5. Update `contracts/config.ts` with the new address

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

Phases 1–6, in order. See full phase details in `docs/phases.md`.

**Current status:** Phase 3 complete (actor approval flow wired). Phase 4 in progress.

---

## 14. Key Anvil Test Accounts

Full account list (addresses + private keys) in `docs/test-accounts.md`.

Admin address: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (also `NEXT_PUBLIC_ADMIN_ADDRESS`)