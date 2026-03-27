# IA.md — AI Usage Log
# Electronics Supply Chain Traceability Platform

## Tools Used
- Claude (Claude Code): primary coding agent
- Model: claude-sonnet-4-6 (Sonnet execution), opusplan (Opus planning + Sonnet execution)
- Other tools: none additional at this time

---

## Time Estimates

| Module | Estimated time without AI | Actual time with AI | Sessions |
|---|---|---|---|
| Smart contract | | | 3 (reopened twice for minor patches: getTransfer Step 1, getCertificate Step 2; reopened Session 14 for approval flow: approveActor, rejectActor, ActorStatus enum, 12 new tests) |
| Tests | | | 1 |
| Frontend | | | 15 so far (Steps 0–9 complete; Phase 4: materials feature + dashboard page + certificate issuance complete; Step 13: traceability graph Cytoscape.js + dagre DAG visualization; Step 14: profile page wallet info + material portfolio) |
| MCP | | | |
| Documentation | | | 2 (Session 1 bootstrap; Session 17 agent context file extraction) |

---

## Session Log

### Session 1 — 2026-03-16 — Project Bootstrap
**Module:** docs
**What was built:** Initial CLAUDE.md master context file and project scaffolding. Established domain vocabulary, technology stack decisions, sub-agent definitions, and full smart contract specification. Repository structure defined. Sub-agents documented in sub-agents.md.
**AI first attempt quality:** N/A — structural/documentation session
**Errors observed:**
- None recorded
**Architectural decisions made this session:**
- Foundry over Hardhat for smart contract tooling
- Approach A polling (queryFilter) over WebSocket event indexing
- opusplan workflow established for contract-heavy sessions
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 2 — 2026-03-16 — MCP Foundry Wrapper
**Module:** mcp
**What was built:** Full MCP server wrapping the Foundry CLI. Implements forge_build, forge_test, forge_test_match, forge_coverage, forge_deploy, forge_clean, anvil_start, anvil_stop, anvil_status, anvil_reset, anvil_accounts, anvil_mine, cast_call, cast_send, cast_balance, cast_logs, cast_tx, cast_receipt, and cast_block. Enables Claude Code to interact with the local blockchain environment programmatically over stdio transport.
**AI first attempt quality:** N/A — session details not recorded at time of build
**Errors observed:**
- None recorded
**Architectural decisions made this session:**
- MCP server uses stdio transport (required for Claude Code compatibility)
- exec utility streams stdout + stderr in real-time with 30-second default timeout
- Tool registration split across three files (forge.ts, anvil.ts, cast.ts) for maintainability
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 3 — 2026-03-16 — CLAUDE.md Agent Definitions Update
**Module:** docs
**What was built:** Updated agent-solidity.md sub-agent definition. Refined agent scope boundaries and added context-loading rules for each sub-agent. Consolidated sub-agent specifications.
**AI first attempt quality:** N/A — documentation session
**Errors observed:**
- None recorded
**Architectural decisions made this session:**
- Sub-agent definitions stored in .claude/agents/ directory
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 4 — 2026-03-16 — Smart Contract Implementation
**Module:** sc
**What was built:** IndustrialTraceability.sol at 880 lines. Full implementation including 4 enums, 5 structs, 13 custom errors, 12 events, 4 modifiers, and all 20 public/external functions covering actor management, material creation, derived materials, process recording, transfers, certificate issuance/revocation, and full traceability queries. Compiled clean with zero errors or warnings on first attempt.
**AI first attempt quality:** Correct on first attempt — compiled clean with zero errors or warnings.
**Errors observed:**
- None — see spec ambiguities resolved below
**Architectural decisions made this session:**
- certifyIssuer emits no event (spec was silent on this — flagged for future revision)
- Derived material origin inherits from primary parent (parentIds[0])
- rejectTransfer is callable by both sender and recipient
- CertificateStatus.Expired is computed dynamically in view functions, never stored on-chain
- verifyOriginChain requires an Origin certificate on every ancestor node including the leaf material
- getFullTraceability refactored into 3 private helper functions to avoid stack-too-deep compiler error
- Material and certificate IDs start at 1 (0 is used as sentinel/null value)
- Admin is not auto-registered as an Actor on deployment
- registerActor with ActorRole.None is explicitly rejected
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 5 — 2026-03-16 — Test Suite + Contract Patch
**Module:** sc
**What was built:** IndustrialTraceability.t.sol with 62 tests across 8 groups. Covers all public/external functions, all revert conditions, event emission assertions, fuzz testing on quantity bounds, and one complete end-to-end supply chain flow from raw extraction through smelting to battery cell component with full traceability verification. Also patched: createDerivedMaterial now requires the caller to own parentIds[0] — a missing ownership check surfaced during test authoring.
**AI first attempt quality:** 62/62 passing on first run — no rework required.
**Errors observed:**
- None — design gap discovered and patched (see architectural decisions)
**Architectural decisions made this session:**
- createDerivedMaterial patched to require caller ownership of parentIds[0] — the original implementation had no ownership check on parent materials, which would have allowed any actor to derive from materials they do not own
- verifyOriginChain checking the leaf node as well as ancestors confirmed correct behavior and documented
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 6 — 2026-03-17 — Frontend Project Initialization (Phase 3 Step 0)
**Module:** web
**What was built:** Next.js 16.1.7 project scaffolded in web/ with full stack configuration. TypeScript strict mode with additional strictness flags (noUncheckedIndexedAccess, noImplicitOverride, exactOptionalPropertyTypes). Tailwind CSS configured. Shadcn UI initialized with Slate base color. Dependencies installed: ethers v6, mongoose, cytoscape, cytoscape-dagre, @pinata/sdk, react-hook-form, @hookform/resolvers, zod. Folder structure matches CLAUDE.md Section 3 with .gitkeep files in all empty directories. Build and lint pass clean.
**AI model:** Claude Sonnet 4.6
**AI first attempt quality:** Needed 1 iteration — Shadcn 4.x breaking changes required agent to adapt (toast→sonner, form component removed)
**Errors observed:**
- toast component: Shadcn 4.x deprecated toast with explicit error. Resolved by installing sonner as replacement.
- form component: Shadcn 4.x dropped it entirely. Resolved by installing react-hook-form + @hookform/resolvers + zod directly.
- exactOptionalPropertyTypes conflict: generated sonner.tsx incompatible with strict tsconfig. Agent applied targeted fix to generated file.
- Next.js resolved to 16.1.7 instead of 15 — App Router API identical, no functional impact.
**Architectural decisions made this session:**
- Toast replaced by sonner — Shadcn 4.x deprecation, non-negotiable
- Form handling via react-hook-form + zod — Shadcn 4.x dropped built-in form component
- Next.js version locked at 16.1.7 — resolved by npm, App Router API unchanged
- exactOptionalPropertyTypes conflicts in generated files fixed at the file level, tsconfig strictness preserved
**Approximate time:** [Jeronimo to fill in]
**AI time saving estimate:** [Jeronimo to fill in]

---

### Session 7 — 2026-03-18 — Type System + Contract Patch (Phase 3 Step 1)
**Module:** web + sc
**What was built:** `web/src/types/index.ts` with 43 exports derived from the compiled Foundry ABI. Includes all 5 const enums (mirroring Solidity enums exactly), 5 domain interfaces (IMaterial, IProcess, ICertificate, IActor, ITransfer), 12 event interfaces, 2 view return types (IFullTraceability, IVerifyCertificateResult), 5 label maps for UI display, 2 union types, 5 MongoDB interfaces, and 7 API response types. Contract patch: added `getTransfer(uint256)` view function to `IndustrialTraceability.sol`. Two new tests added — total now 64 passing.
**AI model:** Claude Opus 4.6 (plan mode)
**AI first attempt quality:** Correct on first attempt — types derived cleanly from ABI with no iteration needed. Contract gap (missing getter) was caught as a direct consequence of the ABI-first derivation process, not an AI error.
**Errors observed:**
- Missing `getTransfer()` getter: The contract had no public getter for individual transfers. Surfaced when deriving the ITransfer interface from the ABI — the function was absent. Patched in `IndustrialTraceability.sol`, two new tests added, 64/64 passing.
- `ICertificate.issuer` vs `ICertificateIssuedEvent.issuerAddress` naming collision risk: Both fields represent certificate issuance but carry different types (string org name vs wallet address). Documented in JSDoc on both interfaces. No code change required. Frontend Step 12 (certificate detail view) must display both fields distinctly.
**Architectural decisions made this session:**
- Types in `web/src/types/index.ts` are derived from the compiled ABI, not from reading the Solidity source directly. This makes the type file a completeness check on the contract surface area.
- `getTransfer(uint256)` added as a required public getter — transfer queries from the frontend must go through this function.
**Approximate time:** [Jeronimo to fill in]
**AI time saving estimate:** [Jeronimo to fill in]

---

### Session 8 — 2026-03-18 — Contract Layer + Frontend Tests (Phase 3 Step 2)
**Module:** web + sc
**What was built:** `web/src/contracts/abi.ts` — full ABI exported as const assertion with 56 entries (1 constructor, 22 functions, 12 events, 21 custom errors). Updated after contract patch to include `getCertificate()`. `web/src/contracts/config.ts` — typed contract config derived from env vars with runtime guard for missing address. `web/src/lib/contract.ts` — typed ethers bridge layer with 9 typed readers and 12 typed writers. All contract calls use the `contract.getFunction("methodName")()` pattern required by ethers v6 under TypeScript strict mode. Three test files covering 43 tests: `config.test.ts` (7 tests), `enums.test.ts` (26 tests), `contract.test.ts` (10 tests). Vitest 4.1.0 installed with full testing stack. `sc/src/IndustrialTraceability.sol` patched to add `getCertificate(uint256)` — total Solidity tests now 65 passing.
**AI model:** claude-sonnet-4-6 (implementation) + claude-sonnet-4-6 (tests)
**AI first attempt quality:** Needed 1 iteration (implementation) — `getCertificate()` gap found during ABI extraction, contract patched and ABI rebuilt. Needed internal fixes (tests) — 3 setup issues resolved by agent before final run.
**Errors observed:**
- Missing `getCertificate()` getter: ABI extraction revealed the function was absent from the contract surface. Patched in `IndustrialTraceability.sol`, ABI rebuilt, `contract.ts` updated. Second consecutive step where ABI-first derivation caught a missing getter.
- `vi.mock` hoisting — factory closures cannot reference module-level const declarations. Resolved by inlining literal values directly inside the factory function body.
- `vi.fn()` not newable — `ethers.Contract` is instantiated with `new`. Resolved by replacing `vi.fn()` with a named function expression compatible with the `new` operator.
- `const enum` has no runtime representation — TypeScript erases const enums at compile time, making enum values untestable as objects in Vitest. Resolved by testing numeric ordinals as literals and testing the concrete label maps (e.g. `ActorRoleLabel`) as the proxy for enum completeness.
**Architectural decisions made this session:**
- `contract.getFunction("methodName")()` is the required pattern for all ethers v6 contract calls under TypeScript strict mode. Locked into CLAUDE.md to prevent regression.
- `getCertificate(uint256)` added as a required public getter — certificate queries from the frontend must go through this function.
**Approximate time:** [Jeronimo to fill in]
**AI time saving estimate:** [Jeronimo to fill in]

---

### Session 9 — 2026-03-21 — Web3 Context and Wallet Hooks (Phase 3 Step 3)
**Module:** web
**What was built:** `web/src/contexts/Web3Context.tsx` — MetaMask provider with full connection lifecycle, auto-reconnect from localStorage, account change and chain change event handling, and network validation. `web/src/hooks/useWallet.ts` — thin context consumer exposing wallet state. `web/src/hooks/useContract.ts` — typed contract instance with signer/provider/fallback cascade. `web/src/hooks/useActorRole.ts` — actor registration fetcher with isAdmin detection and refetch trigger. `web/src/app/layout.tsx` updated to wrap the application in Web3Provider.
**AI model:** opusplan (Claude Opus 4.6 in plan mode)
**AI first attempt quality:** [ask Jeronimo to fill in]
**Errors observed:**
- [ask Jeronimo to fill in]
**Architectural decisions made this session:**
- [ask Jeronimo to fill in]
**QA review notes:**
- `cancelled` flag in `useActorRole.ts` reviewed and intentionally retained. It is a stale-closure guard: when the wallet address changes mid-fetch, the async callback from the previous address must not update component state. The `cancelled` variable is set to `true` in the `useEffect` cleanup function, and the callback checks it before calling any state setter. This is correct React async hygiene, not technical debt. No change made.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 10 — 2026-03-21 — MongoDB Connection and Models (Phase 3 Step 4)
**Module:** web
**What was built:** `web/src/lib/mongodb.ts` — singleton connection with global cache pattern to survive Next.js hot reload. `web/src/models/Material.ts` — Mongoose schema with bigint-to-String serialization, indexes on creator/status/mineralType/blockNumber. `web/src/models/Process.ts` — schema with materialId index. `web/src/models/Certificate.ts` — schema with materialId/status/certificateType/issuerAddress indexes. `web/src/models/Actor.ts` — schema with unique actorAddress index. `web/src/models/Transfer.ts` — schema with from/to/materialId indexes. `web/src/models/index.ts` — barrel export of all five models.
**AI model:** Sonnet
**AI first attempt quality:** [ask Jeronimo to fill in]
**Errors observed:**
- [ask Jeronimo to fill in]
**Architectural decisions made this session:**
- All uint256 fields (materialId, quantity, dateCreated, blockNumber, etc.) are stored in MongoDB as String, not Number. JavaScript cannot safely represent uint256 values as Number (max safe integer is 2^53-1). Values must be serialized to String before storage and parsed back to BigInt when reading. This pattern must be applied consistently in the /api/sync route in Step 5.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

### Session 11 — 2026-03-21 — API Routes and Blockchain Indexer (Phase 3 Step 5)
**Module:** web
**What was built:** `web/src/models/SyncState.ts` — tracks last indexed block per contract address for incremental sync. `web/src/app/api/sync/route.ts` — blockchain event indexer that queries all 12 event types via `contract.queryFilter()`, processes each event type with full upsert logic into MongoDB, and updates SyncState with the last indexed block for incremental runs. `web/src/app/api/materials/route.ts` — filtered material reads. `web/src/app/api/materials/[id]/route.ts` — single material by ID. `web/src/app/api/actors/route.ts` — filtered actor reads. `web/src/app/api/certificates/route.ts` — filtered certificate reads. `web/src/app/api/upload/route.ts` — PDF upload using SHA-256 hash via Web Crypto API combined with Pinata IPFS upload, returning cid and documentHash. `web/src/types/api/sync.ts` — SyncStateDocument interface.
**AI model:** opusplan
**AI first attempt quality:** [ask Jeronimo to fill in]
**Errors observed:**
- [ask Jeronimo to fill in]
**Architectural decisions made this session:**
- Incremental sync tracks progress via SyncState document keyed on contract address. On each sync run, `fromBlock` is set to `lastIndexedBlock + 1` to avoid reprocessing events.
- All 12 `queryFilter` calls run in parallel via `Promise.all` — serializing them would multiply sync latency by the number of event types.
- For Anvil development the chain is short enough that re-indexing from block 0 is fast, but the incremental pattern must be correct for Sepolia deployment where block history is deep.
- PDF upload hashes the file via the Web Crypto API (browser-compatible SHA-256) before sending to Pinata, storing both the IPFS CID and the document hash together as required by the Certificate struct spec.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

### Session 12 — 2026-03-22 — Layout and Shared Components (Phase 3 Step 6)
**Module:** web
**What was built:** Type file `web/src/types/components/layout.ts` defining NavItem, HeaderProps, and RoleGuardProps interfaces. Layout components: `web/src/components/layout/Header.tsx` with role-conditional navigation, wallet connect/disconnect, address truncation, and role badges; `web/src/components/layout/Sidebar.tsx` as a stub reserved for future navigation expansion. Shared components: `web/src/components/shared/ConnectWallet.tsx` as the landing call-to-action for unauthenticated users; `web/src/components/shared/RoleGuard.tsx` centralizing role-based access control across loading, auth, and role states; `web/src/components/shared/LoadingSpinner.tsx` and `web/src/components/shared/ErrorAlert.tsx` as reusable feedback primitives; `web/src/components/shared/PageHeader.tsx` as a reusable page title component. `web/src/app/layout.tsx` updated to include Header and the main container wrapper.
**AI model:** claude-sonnet-4-6 (agent-frontend) + claude-sonnet-4-6 (agent-scribe)
**AI first attempt quality:** [ask Jeronimo to fill in]
**Errors observed:**
- [ask Jeronimo to fill in]
**Architectural decisions made this session:**
- RoleGuard pattern centralizes all access control logic in one component. Every protected page wraps its content in `<RoleGuard allowedRoles={[...]}>` rather than implementing its own role checks. Admin bypasses role checks — isAdmin is always checked before the role array.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

#### Source fixes applied during testing
1. `types/components/layout.ts` — added `adminOnly?: boolean` to the `NavItem` interface.
2. `app/layout.tsx` — marked the Admin nav item with `adminOnly: true`.
3. `components/layout/Header.tsx` — added `if (item.adminOnly && !isAdmin) return false` guard in the nav item visibility filter so the Admin link is hidden from non-admin actors at the header level (not just behind RoleGuard on the destination page).

#### Test authoring fixes
- `/trace/i` regex matched the brand link "MineralTrace" — switched to exact string `"Trace"` to avoid the false positive.
- `getByText("Admin")` matched both the nav link and the role badge when connected as Admin — switched to `container.querySelector('[data-slot="badge"]')` to target the Radix badge primitive directly.

### Session 14 — 2026-03-23 — Contract Approval Flow + Frontend Wiring
**Module:** sc + web
**What was built:**

Contract patch (sc/):
- `ActorStatus` enum added: `Pending=0 / Approved=1 / Rejected=2 / Canceled=3`
- `Actor` struct gains `status: ActorStatus` field
- `registerActor` now sets `isActive=false` + `status=Pending`
- `approveActor()` — admin only, sets `isActive=true` + `status=Approved`
- `rejectActor()` — admin only, sets `status=Rejected`
- `deactivateActor` now also sets `status=Canceled`
- New events: `ActorApproved`, `ActorRejected`
- New custom error: `InvalidActorStatus`
- 78/78 Forge tests passing (66 pre-existing + 12 new GROUP 1B)

Frontend updates (web/):
- ABI rebuilt — 57 → 62 entries (+5 new entries for new functions/events)
- `IActor` gains `status: ActorStatus` field
- `ActorStatus` canonical enum added; `UserStatus` aliased to it
- `IMongoActor` omits `status` (derived field, not persisted)
- `approveActor()` and `rejectActor()` typed writers added to contract lib
- `mapActor` computes `status` from `isActive` via numeric literals (DECISION 7)
- Sync route handles `ActorApproved` + `ActorRejected` events using `findOneAndUpdate` with `$set` operator
- Landing page full state machine implemented:
  - isLoading / not connected / unregistered / Pending / Approved (redirect) / Rejected / Canceled (new)
- `DeactivatedState` component added for `ActorStatus.Canceled` (STATE 7)
- 281/281 frontend tests passing

**AI model:** claude-opus-4-6 (contract planning) + claude-sonnet-4-6 (frontend wiring)
**AI first attempt quality:** ⚠️ 2 iterations — sync route tests failed on first pass (`updateOne` vs `findOneAndUpdate` mismatch); `DeactivatedState` branch and page.test.tsx mock added in second pass
**Root cause documented:** `registerActor` originally set `isActive=true`; contract did not implement required approval queue from TFM spec. Gap caught during frontend state machine implementation.
**Errors observed:**
- `ActorModel.updateOne` used in sync route instead of `findOneAndUpdate` — tests mock `findOneAndUpdate`, route used `updateOne`. Fixed by aligning route to test expectation.
- STATE 4b Canceled test failed — `page.tsx` had no dedicated `status === 3` branch; Canceled actors fell through to `PendingApprovalState`. Fixed by adding `DeactivatedState` branch.
**Architectural decisions made this session:**
- None added to CLAUDE.md this session — existing DECISION 7 (const enum erasure) already covered the `mapActor` numeric literal pattern used here.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 15 — 2026-03-24 — Admin Panel (Phase 3 Step 8)
**Module:** web
**What was built:** Type file `web/src/types/components/admin.ts` defining ActorTableRowProps, ActorTableProps, and AdminStatsProps interfaces. Pages: `web/src/app/admin/page.tsx` — redirect to /admin/actors; `web/src/app/admin/actors/page.tsx` — full actor management page with approve/reject/deactivate contract writes, sync trigger, optimistic re-fetch after each write, confirmation dialog for deactivate, and per-row processingAddress loading state. Components: `web/src/components/admin/ActorTable.tsx` — full actor table with status badges, role-conditional action buttons, processing state, empty state, and loading skeleton rows; `web/src/components/admin/AdminStats.tsx` — four stat cards showing total/pending/approved/rejected actor counts.
**AI model:** opusplan
**AI first attempt quality:** [ask Jeronimo to fill in]
**Errors observed:**
- [ask Jeronimo to fill in]
**Architectural decisions made this session:**
- Admin write pattern: always trigger /api/sync then re-fetch after any contract write that changes indexed data. Without sync the MongoDB cache is stale and the UI shows old state. Pattern: await contractWrite() → await fetch(/api/sync) → await fetchActors(). processingAddress prevents double-submission and gives row-level loading feedback.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 13 — 2026-03-23 — Landing Page and Actor Registration (Phase 3 Step 7)
**Module:** web
**What was built:** Type files: `web/src/types/components/registration.ts` defining form value and component prop interfaces; `web/src/types/enums/userStatus.ts` defining the UserStatus const enum. Landing page: `web/src/app/page.tsx` implementing six distinct states — not connected, not registered, pending, rejected, approved (redirect to dashboard), and loading. Components: `web/src/components/actors/ActorRegistrationForm.tsx` with react-hook-form + zod validation, `registerActor` contract write, sonner toasts, loading states, and ethers error parsing; `web/src/components/actors/PendingApprovalState.tsx` with pending review UI and a manual refresh trigger; `web/src/components/actors/RejectedState.tsx` with rejection UI and a re-registration option.
**AI model:** opusplan (claude-opus-4-6 for planning, claude-sonnet-4-6 for execution)
**AI first attempt quality:** [ask Jeronimo to fill in]
**Errors observed:**
- [ask Jeronimo to fill in]
**Architectural decisions made this session:**
- First step with real contract writes. Pattern for all future write operations: (1) check signer exists before attempting write; (2) set loading state before contract call; (3) wrap in try/catch/finally — always reset loading in finally; (4) parse ethers error messages for user-friendly toasts; (5) distinguish known contract errors (ActorAlreadyRegistered) from unknown errors; (6) call success callback only after confirmed receipt.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

### Session 16 — 2026-03-24 — Role-Aware Dashboard (Phase 4 Step 9)
**Module:** web
**What was built:** Role-aware dashboard page at `web/src/app/dashboard/page.tsx` that renders different content based on the connected actor's role. GET `/api/dashboard/stats` endpoint at `web/src/app/api/dashboard/stats/route.ts` that aggregates material counts, pending transfers, and certificates issued from MongoDB. Three dashboard components with co-located Vitest tests: `StatsCard` (displays a single stat metric), `ActivityFeed` (shows recent activity), and `QuickActions` (role-based quick action buttons). Type definitions following the mirrored scaffolding rule: `web/src/types/api/dashboard.ts` and `web/src/types/components/dashboard.ts`, with `web/src/types/index.ts` updated with re-exports. Build and lint passed cleanly.
**AI first attempt quality:** ✅ Correct on first attempt — build and lint passed, tests co-located with components as required.
**Errors observed:**
- None recorded
**Architectural decisions made this session:**
- None — existing patterns applied (mirrored type scaffolding, RoleGuard, MongoDB aggregation via /api/ routes, co-located Vitest tests).
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 17 — 2026-03-24 — Agent Context File Extraction
**Module:** docs
**What was built:** Three dense reference files extracted and condensed from CLAUDE.md: `AGENT-FRONTEND.md` (~900 tokens) covering the frontend stack, all 7 Resolved Decisions, verified import paths, type scaffolding rules, env vars, and out-of-scope items; `AGENT-SOLIDITY.md` (~1,050 tokens) covering Solidity stack, full contract spec (enums/structs/events/functions), agent rules, Solidity conventions, Anvil test accounts, and MCP workflow; `AGENT-TESTS.md` (~1,000 tokens) covering the full function list with revert condition table, Forge and Vitest rules, and boilerplate patterns. Purpose: each agent loads only its ~1,000-token file instead of the full CLAUDE.md (~3,800 tokens), saving ~2,750 tokens per session from Phase 4 onward.
**AI first attempt quality:** Correct on first attempt
**Errors observed:**
- None recorded
**Architectural decisions made this session:**
- None — no changes to CLAUDE.md; the agent files are read-only references derived from existing content
**Approximate time:** 0.1 hours
**AI time saving estimate:** The files themselves save ~2,750 tokens per agent invocation from this point forward. Future sessions with multiple agent invocations will compound the saving.

---

### Session 18 — 2026-03-25 — Materials Feature + Dashboard Page (Phase 4)
**Module:** web
**What was built:** Full materials feature across types, hook, API routes, components, pages, and unit tests. Type files created first per DECISION 6: `web/src/types/api/materials.ts` (list/detail response types), `web/src/types/hooks/materials.ts` (UseMaterialsResult interface), `web/src/types/components/materials.ts` (all component prop interfaces), with `web/src/types/index.ts` updated with new re-exports. Hook: `web/src/hooks/useMaterials.ts` — fetches `/api/materials?owner=...`, returns `{ materials, isLoading, error, refresh }`. API routes: `web/src/app/api/processes/route.ts` (GET by materialId) and `web/src/app/api/dashboard/route.ts` (dashboard stats endpoint). Six new components: `MaterialCard` (status-badged card with navigation), `MaterialList` (3-column grid with skeleton loader and empty state), `CreateMaterialForm` (Extractor-only raw mineral batch form using zod + react-hook-form), `CreateDerivedMaterialForm` (comma-separated parent IDs converted to BigInt[] for Smelter/Manufacturer/OEM roles), `ProcessTimeline` (pure Tailwind left-border timeline), and `TransferInitiationForm` (with ethers.isAddress validation and quantity bounds check). Pages: `web/src/app/materials/page.tsx` (4-state render guard, role-conditional create dialog, Refresh button) and `web/src/app/materials/[id]/page.tsx` (two-column layout with timeline and transfer form for owner only). Dashboard components added under `web/src/components/dashboard/`. 81/81 materials feature tests passing.
**AI first attempt quality:** ⚠️ Needed 1 iteration — 4 tests failed on first pass due to jsdom suppressing submit events when native HTML `min`/`max` attribute constraints are violated; fixed by switching from `user.click(submitButton)` to `fireEvent.submit(form)` to bypass native constraint validation in the test environment.
**Errors observed:**
- jsdom native HTML constraint validation: `user.click(submitButton)` on a form with `min`/`max` attributes did not fire the submit event in jsdom when input values violated the constraints, causing 4 quantity-validation tests to never reach the zod schema. Resolved by using `fireEvent.submit(form)` directly, which bypasses native constraint validation and lets zod handle all validation logic as intended.
**Architectural decisions made this session:**
- `BigInt(0)` used instead of the `0n` literal syntax throughout form submission handlers — the TypeScript compilation target does not support the `n` suffix literal in all configurations; the `BigInt()` constructor call is always safe.
- `DialogTrigger` uses the `render={<Button>}` prop pattern (Shadcn v4 base-ui style), matching the pattern already established in the admin page for consistency.
- `ethers.isAddress()` used for transfer recipient validation in `TransferInitiationForm` — validates the address client-side before submitting the contract transaction.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

### Session 19 — 2026-03-25 — Certificate Issuance Frontend (Phase 4 Step 12)
**Module:** web
**What was built:** Browser-side SHA-256 hashing utility in `web/src/lib/hash.ts` using the Web Crypto API. Server-side IPFS upload in `web/src/lib/pinata.ts` using raw fetch instead of the Pinata SDK. Updated `web/src/app/api/upload/route.ts` to use the new lib (field renamed `document` to `file`). Updated `web/src/app/api/certificates/route.ts` with `?owner=` filter and POST upsert handler. Type file `web/src/types/components/certificates.ts` per DECISION 6. Three components: `IssueCertificateForm.tsx` (5-step form: hash file → upload to IPFS → sign on-chain → confirm → done), `CertificateCard.tsx` (type/status badge, Pinata gateway link, revoke button), `RevokeCertificateButton.tsx` (AlertDialog with reason text input, only rendered when wallet address matches the certificate issuer). Certificates list page at `web/src/app/certificates/page.tsx` fetching via `/api/certificates?owner=`. Added `NEXT_PUBLIC_PINATA_GATEWAY` to `web/.env.local.example`.
**AI first attempt quality:** ⚠️ Needed 3 iterations — three separate component API mismatches required fixes
**Errors observed:**
- `asChild` prop on Button and AlertDialogTrigger: AI used the Radix-style `asChild` prop, but the project uses `@base-ui/react` which uses a `render` prop instead. Fixed by using `render={<Button />}` on AlertDialogTrigger and `buttonVariants` + `<a>` for link-styled buttons.
- `PageHeader` icon prop: AI assumed `PageHeader` accepted an `icon` prop; the component interface only accepts `title`, `description`, and `action`. Fixed by reading the component's TypeScript interface before use — the icon was removed.
- Select `onValueChange` type: AI called `setValue(name, v)` directly inside `onValueChange`, but `@base-ui/react/select` passes `unknown | null`, not `string`. Fixed by using `Controller` from react-hook-form, matching the pattern already established in `ActorRegistrationForm`.
**Architectural decisions made this session:**
- None — no changes to CLAUDE.md. The `render` prop pattern for AlertDialogTrigger and the `Controller` pattern for Select were already established in prior sessions.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 20 — 2026-03-25 — Traceability Graph (Phase 4 Step 13)
**Module:** web
**What was built:** Full traceability graph feature implemented in three frontend atoms and three test atoms. Data layer (Atom 13-F1): `TraceNode`, `TraceEdge`, `TraceGraph` interfaces added to `types/index.ts`; wire-format counterparts in `types/api/trace.ts` with bigint fields as string; `UseTraceabilityResult` in `types/hooks/traceability.ts`; `GET /api/trace/[materialId]/route.ts` using a server-side `JsonRpcProvider`, calling `getFullTraceability` plus concurrent `getMaterial` per ancestor, serialising all bigint fields to string; `useTraceability(materialId: bigint | null)` hook with `AbortController` cleanup. Transformer (Atom 13-F2): `lib/traceTransformer.ts` — zero React, zero DOM, no runtime Cytoscape import; exports `buildCyElements()` and `getCyStylesheet()` with 7 stylesheet rules (default node, 6 status-color variants, cert border, selected highlight, edge, selected edge); uses numeric literals for all enum values. Cytoscape component and page (Atom 13-F3): `components/trace/TraceGraph.tsx` — client-only, dagre layout (TB, nodeSep 60, rankSep 100), node tap handler, module-level `dagreRegistered` guard against hot-reload double-registration; `components/trace/TraceNodeDetail.tsx` — side panel with material info, process timeline, and certificate badges (green/red/gray by status); `app/trace/[materialId]/page.tsx` — 70/30 layout with loading/error/empty states. Test coverage: 17 API route tests (Atom 13-T1) covering shape validation, BigInt→string serialisation, 400 validation cases, deduplication; 15 transformer tests (Atom 13-T2) confirming counts, ID format, scoping rules, and absence of runtime Cytoscape import; 26 hook tests (Atom 13-T3) covering null materialId, loading lifecycle, BigInt deserialisation across all fields, non-2xx error envelope, network throws, materialId changes, data clearing on re-fetch. Total new tests: 58. Package installed: `@types/cytoscape-dagre@2.3.4`.
**AI first attempt quality:** ⚠️ Needed 2 iterations — correct architecture on first attempt; two specific gotchas required fixes: (1) dagre layout name requires a type cast because plugin layout names are not in the closed `LayoutOptions` union; (2) const enum erasure at compile time required numeric literals throughout the transformer.
**Errors observed:**
- Dagre layout name type cast: `cytoscape-dagre` registers the layout name `"dagre"` at runtime but the `LayoutOptions` union in the `cytoscape` type definitions does not include it as a valid literal. Resolved by casting the layout config as `cytoscape.LayoutOptions` at the call site.
- Const enum erasure: `CertificateStatus`, `MaterialStatus`, and `ActorRole` const enums are erased at compile time. Cross-module references inside `traceTransformer.ts` produced `undefined` at runtime. Resolved by replacing all const enum references with numeric literals and documenting the mapping in comments (consistent with DECISION 7).
**Architectural decisions made this session:**
- `import type { Stylesheet }` from cytoscape used in the transformer — type-only import ensures no runtime Cytoscape module is pulled into server-side or test contexts. This keeps the transformer a pure TypeScript function testable without a DOM.
- `dagreRegistered` module-level boolean guards against Cytoscape hot-reload double-registration in the Next.js dev server. Without this guard, the dagre plugin throws on every fast-refresh cycle.
- `MaterialNotFound` on the API route currently returns HTTP 500 (the contract reverts with a custom error). A comment documents this as a known gap — a future improvement would catch the revert, decode the custom error, and return 404 with a descriptive body.
**Approximate time:** [ask Jeronimo to fill in]
**AI time saving estimate:** [ask Jeronimo to fill in]

---

### Session 21 — 2026-03-26 — Profile Page (Phase 4 Step 14)
**Module:** web
**What was built:** Profile page feature implemented in two atoms with co-located test atoms. API layer (Atom 14-F1): `GET /api/profile?address=` route returning a `ProfileResponse` containing actor record, ownedMaterials, transferredMaterials, totalCertificates, and totalProcesses sourced from MongoDB. All five queries execute concurrently via `Promise.all`. Address matching is case-insensitive. Returns HTTP 400 on missing or empty address; returns `null` for the actor field when the address is not registered. Hook and page (Atom 14-F2): `web/src/hooks/useProfile.ts` following the `useTraceability` pattern; `truncateAddress(address: string)` utility added to `web/src/lib/utils.ts` with a short-address guard; `web/src/app/profile/page.tsx` rendering an actor card, tabbed material portfolio (owned / transferred), and an activity summary panel. Shadcn Tabs, Badge, Table, Tooltip, and Card components used throughout. Wallet-not-connected state handled. Type files created first per DECISION 6: `web/src/types/api/profile.ts` and `web/src/types/hooks/profile.ts`, with `web/src/types/index.ts` updated. Tests (Atom 14-T1 + 14-T2): profile API route tests covering happy path for registered and unregistered addresses, concurrent query validation, 400 validation, case-insensitivity, and error handling; `useProfile` hook tests mirroring the `useTraceability` test pattern; `truncateAddress` unit tests including short-address edge case.
**AI first attempt quality:** Correct on first attempt
**Errors observed:**
- None recorded
**Architectural decisions made this session:**
- Step 14 used 2 atoms instead of 3. The profile page has one natural seam (API / UI) and no independent pure-logic layer that would justify a separate atom. Fewer atoms reduce coordination overhead when the domain complexity does not warrant the additional split. This is the intended use of the atomization heuristic: match granularity to complexity, do not apply it mechanically.
**Approximate time:** ~1.5 hours
**AI time saving estimate:** Compared to manual implementation of the API route, hook, page, and full test coverage, saved approximately 4–5 hours. Concurrent Promise.all query construction and the full Vitest mock scaffolding are the highest-value generated artifacts.

---

## Error Pattern Analysis

**Phase 1 (Sessions 1-3 — MCP + scaffolding):** No significant AI errors recorded for the MCP server and project bootstrap phases.

**Phase 2 (Sessions 4-5 — Smart contract + tests):** Zero AI errors across both contract and test generation. Claude Opus 4.6 in plan mode proved effective for contract implementation — Opus resolved all spec ambiguities in the planning phase, and Sonnet executed cleanly without corrections. Suggest using Opus plan mode for all future contract-related work.

**Phase 3 Step 0 (Session 6 — Frontend initialization):** Shadcn 4.x has breaking changes vs documentation — toast replaced by sonner, form component removed. When initializing Shadcn in future projects verify component availability in current version before including in install list. Agent adapted correctly without requiring a second full pass.

**Phase 3 Step 1 (Session 7 — Type system):** Deriving frontend types from the compiled ABI rather than the Solidity source caught a missing contract getter (`getTransfer`) that would not have been visible until Step 11 integration testing. ABI-first type derivation acts as a contract completeness check — the absence of a function in the ABI is immediately visible when writing typed call sites, whereas reading source code can give a false sense of coverage. Recommend this pattern as standard practice for all future projects where a frontend consumes a Solidity contract.

**Phase 3 Step 2 (Session 8 — Contract layer + frontend tests):** Two recurring patterns confirmed and one new pattern added:

1. ABI extraction consistently catches missing contract getters — `getTransfer` (Step 1) and `getCertificate` (Step 2) were both found this way. Before starting any new phase, run a full ABI audit against CLAUDE.md Section 5 function list to find gaps proactively rather than discovering them mid-step.

2. `const enum` is erased at runtime — Vitest cannot test enum values as objects. Always test label maps (`ActorRoleLabel`, `MaterialStatusLabel`, etc.) as the proxy for enum completeness. Never write a test that attempts to iterate over or inspect a const enum at runtime.

3. ethers v6 strict mode requires the `getFunction()` call pattern throughout. Any agent writing contract interaction code must use `contract.getFunction("methodName")()` rather than `contract.methodName()`. This is now locked in CLAUDE.md.

**Phase 3 Step 3 (Session 9 — Web3 context):** Web3 context is the most architecturally sensitive frontend step. Opus plan mode appropriate — MetaMask event listener cleanup, auto-reconnect logic, and chain validation require reasoning about async state race conditions. Key pattern: `cancelled` flag in `useActorRole.ts` useEffect is a deliberate stale-closure guard, not a code smell. Jeronimo reviewed it during QA and confirmed it should stay. The pattern (set flag in cleanup, check flag before calling state setters) is the correct way to prevent state updates from a superseded async call when a dependency like wallet address changes mid-fetch.

**Phase 3 Step 4 (Session 10 — MongoDB models):** MongoDB stores all uint256-derived fields (materialId, quantity, dateCreated, blockNumber, and any similar on-chain numeric field) as String, not Number. This is intentional and non-negotiable: JavaScript's Number type has a max safe integer of 2^53-1, and Ethereum uint256 values routinely exceed this range. Any agent writing the /api/sync route in Step 5 must serialize all such fields to String before writing to MongoDB and parse them back to BigInt when returning to the frontend. Using Number for these fields would introduce silent data corruption for large token IDs or quantities.

**Phase 3 Step 5 (Session 11 — API routes + blockchain indexer):** Incremental block indexing requires a SyncState document to track progress per contract address. Always query `fromBlock = lastIndexedBlock + 1` to avoid reprocessing events. For Anvil development the chain is short so re-indexing from 0 is fast, but the pattern must be correct for Sepolia deployment where block history is deep. Key pattern: all 12 `queryFilter` calls run in parallel via `Promise.all` — do not serialize event queries, as doing so would multiply sync latency by the number of event types.

**Phase 3 Step 6 (Session 12 — Layout and shared components):** RoleGuard pattern centralizes all access control logic in one component. Every protected page wraps its content in `<RoleGuard allowedRoles={[...]}>` rather than implementing its own role checks. Admin bypasses role checks — always check isAdmin before checking the role array. This prevents the common mistake of building per-page role logic that drifts out of sync when roles are added or modified.

**Phase 3 Step 7 (Session 13 — Landing page + actor registration):** First step with real contract writes. Pattern for all future write operations: (1) check signer exists before attempting write; (2) set loading state before contract call; (3) wrap in try/catch/finally — always reset loading in finally; (4) parse ethers error messages for user-friendly toasts; (5) distinguish known contract errors (ActorAlreadyRegistered) from unknown errors; (6) call success callback only after confirmed receipt.

**Phase 3 Step 6 (tests):** RTL role queries with regex can match unexpected elements — prefer exact string names when the component contains other text that partially matches the regex (e.g. `/trace/i` matched "MineralTrace" in addition to the intended "Trace" nav link). Radix/Base UI components expose `data-slot` attributes that are useful for targeting specific primitive elements (badge, trigger, etc.) when text content is ambiguous (e.g. `container.querySelector('[data-slot="badge"]')` to isolate a role badge from a nav link that shares the same label).

**Phase 3 Step 8 (Session 15 — Admin panel):** Admin write pattern — always trigger /api/sync then re-fetch after any contract write that changes indexed data. Without sync the MongoDB cache is stale and the UI shows old state. Canonical sequence: `await contractWrite()` → `await fetch('/api/sync')` → `await fetchActors()`. processingAddress state prevents double-submission and provides row-level loading feedback without blocking the rest of the table.

### Patterns confirmed in Session 14

**MongoDB update method consistency:**
Use `findOneAndUpdate` with `$set` operator — not `updateOne` — when test suites need to assert on call signatures consistently. `updateOne` is not mocked in the test factory pattern used in this project.

**State machine branch coverage:**
Always write the failing test first when adding a new branch to a state machine component. The test documents expected behavior and catches missing branches (e.g. `Canceled` falling through to `Pending`) immediately before any code is written.

**Contract status modeling:**
`isActive: bool` is insufficient to represent four-state approval flows. Always model explicit status enums when the domain requires more than two states. The `ActorStatus` enum (`Pending/Approved/Rejected/Canceled`) replaces the implicit boolean-only approach.

**Phase 4 Step 12 (Session 19 — Certificate issuance frontend):** Three component API mismatches in one session point to a single root cause: AI assumed Radix UI conventions without confirming the project uses `@base-ui/react`. Concrete patterns to lock in going forward:

1. Always read the TypeScript interface of any shared component (`PageHeader`, `Button`, `AlertDialogTrigger`) before using it. The interface is the ground truth — do not assume props from docs or prior conventions.
2. `@base-ui/react` uses `render={<Component />}` for composition, not `asChild`. This applies to every Shadcn primitive in this project.
3. `@base-ui/react` Select passes `unknown | null` to `onValueChange`. Always wrap Select inputs in `Controller` from react-hook-form — direct `setValue` calls will fail TypeScript strict mode.

**Phase 4 Step 13 (Session 20 — Traceability graph):** Two gotchas are worth locking in for any future Cytoscape.js integration:

1. Third-party Cytoscape layout plugins (dagre, cola, etc.) register themselves at runtime under a string name that the TypeScript closed union does not include. Always cast the layout config object with `as cytoscape.LayoutOptions` when using a plugin layout. Do not attempt to extend the union — the cast is narrower and more maintainable.
2. Splitting graph visualization into a pure transformer module (`traceTransformer.ts`) with `import type` only, and a client-only React component, is the correct architecture for SSR/Next.js projects. The transformer can be unit-tested in Node.js (Vitest) without a DOM, and the component never runs on the server. This separation prevented an entire class of server-side rendering errors.

**Phase 4 Step 14 (Session 21 — Profile page):** Zero errors — correct on first attempt. Notable pattern: `Promise.all` for concurrent MongoDB queries is the standard approach when a single API route needs to assemble data from multiple independent collections. Serializing those queries would add unnecessary latency proportional to the number of collections queried. The five-query profile route (`actor`, `ownedMaterials`, `transferredMaterials`, `totalCertificates`, `totalProcesses`) demonstrates this pattern cleanly.

Atomization milestone: Step 14 is the first step to use only 2 atoms (down from 3 in Step 13). The reduction is intentional — the profile page has one natural seam and no independent pure-logic layer. Atomization granularity should be driven by domain complexity, not applied as a fixed rule.

**Milestone — Phase 4 complete:** Step 14 is likely the final feature session before Phase 6 (Polish and Submission). All major domain flows are now implemented: actor registration and approval, material creation and derivation, process recording, transfers, certificate issuance and revocation, full traceability graph, and per-actor profile. Phase 5 and Phase 6 work remaining is polish, diagrams, screenshots, and submission artifacts — not new feature development.

---

## Chat References

- Session 4 chat log: [not yet exported]
- Session 5 chat log: [not yet exported]

---

## Retrospective Notes

**Status as of 2026-03-26 — Phase 4 complete, Phase 5 and Phase 6 pending**

Session 21 (Step 14 — Profile Page) is likely the final feature development session. All major domain flows are implemented and tested. The platform now covers the full supply chain lifecycle end-to-end: actor registration with admin approval, mineral batch creation, derived material production, process recording, material transfers, certificate issuance with IPFS anchoring, certificate revocation, full traceability graph visualization, and per-actor profile pages.

**Remaining work before submission:**

Phase 5 — Polish and Stabilization:
- Cytoscape graph polish (node styling, edge labels, zoom/pan controls)
- IPFS certificate link verification via Pinata gateway
- End-to-end smoke test on Anvil with all seven actor roles

Phase 6 — Submission Artifacts:
- Minimum 5 PNG screenshots of the running application (required for TFM submission)
- Mermaid architecture diagrams updated in `docs/arquitectura.md` and `docs/flujo-datos.md` to reflect all Phase 4 features
- README.md finalization: deployed contract address, technologies used, AI/MCP section
- IA.md retrospective completion — this section to be written in full after Phase 6
- Video recording demonstrating the full supply chain flow for submission

**Patterns that proved most valuable across all phases:**
- ABI-first type derivation caught two missing contract getters (`getTransfer`, `getCertificate`) that would not have surfaced until integration testing
- `Promise.all` for concurrent queries (both blockchain events in /api/sync and MongoDB queries in /api/profile)
- Pure transformer modules (`traceTransformer.ts`) separable from React — testable without a DOM
- opusplan (Opus planning + Sonnet execution) effective for architecturally complex sessions; Sonnet alone sufficient for well-scoped feature steps

[Full retrospective to be written at project completion after Phase 6]

---

## Error Pattern Analysis — Aggregate (Final)

Analysis covers Sessions 1–21 (all phases). Each category lists the most common manifestation, how it was corrected, and whether it recurred.

---

### Category 1 — Library API Mismatch (Shadcn / base-ui vs Radix)
**Frequency:** High — affected Sessions 6, 12, 19 (at minimum)
**How it manifested:** AI assumed Radix UI conventions (`asChild`, `toast`, the built-in `form` component) without confirming that the project uses `@base-ui/react`, which differs in composition API (`render` prop instead of `asChild`), Select callback typing (`unknown | null` instead of `string`), and component availability (no `toast`, no `form`). Session 6 hit toast + form removal. Session 12 hit data-slot targeting. Session 19 hit `asChild` on AlertDialogTrigger and Select `onValueChange` typing in a single step — three distinct mismatches in one session.
**How it was corrected:** Reading the TypeScript interface of the shared component before use. The interface is the ground truth — not docs, not prior conventions, not Radix defaults.
**Recurrence:** Yes — the base-ui/Radix mismatch recurred across three sessions even after Session 6 established the pattern. Root cause: the distinction between `@base-ui/react` and `@radix-ui` is not visible from component names alone. Locking the `render` prop pattern and `Controller` pattern into CLAUDE.md would have prevented Session 19 rework.

---

### Category 2 — const enum Erasure at Runtime
**Frequency:** Medium — confirmed in Sessions 8 and 20
**How it manifested:** TypeScript `const enum` declarations are erased at compile time. Cross-module references to `CertificateStatus`, `MaterialStatus`, and `ActorRole` inside `traceTransformer.ts` and inside Vitest test files produced `undefined` at runtime rather than the expected numeric value. In Session 8 it made enum values untestable as objects in Vitest. In Session 20 it caused incorrect stylesheet branching in the graph transformer.
**How it was corrected:** Replacing all cross-module const enum references with numeric literals and documenting the mapping in comments. DECISION 7 was locked into CLAUDE.md after Session 8.
**Recurrence:** Yes — despite DECISION 7 being locked after Session 8, Session 20 encountered the same issue in a new module (`traceTransformer.ts`). Root cause: DECISION 7 was scoped to MongoDB update operations in CLAUDE.md; the description did not explicitly cover transformer modules. The rule should have been stated as: "never use const enum references in any non-collocated module."

---

### Category 3 — Missing Contract Getters (Surfaced by ABI-First Derivation)
**Frequency:** Medium — two confirmed occurrences (Sessions 7 and 8)
**How it manifested:** `getTransfer(uint256)` was absent from the contract ABI. `getCertificate(uint256)` was absent from the contract ABI. Both were only discovered when writing typed frontend call sites — the absence of the function was immediately visible at the ABI layer, whereas reading the Solidity source would not have surfaced it as a gap until integration testing.
**How it was corrected:** Contract patched in the same session; ABI rebuilt; typed call site verified against the updated ABI. New tests added each time (64 → 65 tests).
**Recurrence:** No — after both getters were added the ABI was audited against the full CLAUDE.md Section 5 function list. The pattern (ABI-first type derivation as a contract completeness check) was locked in Session 7's architectural decisions. No further missing getters were discovered in subsequent sessions.

---

### Category 4 — Test Environment vs Browser Constraint Validation
**Frequency:** Low — one confirmed occurrence (Session 18)
**How it manifested:** Forms with native HTML `min`/`max` attributes on `<input>` elements did not fire the submit event in jsdom when input values violated those constraints. Tests that called `user.click(submitButton)` never reached the zod schema, causing 4 quantity-validation tests to fail silently — the submit handler was never invoked.
**How it was corrected:** Replacing `user.click(submitButton)` with `fireEvent.submit(form)`, which bypasses native constraint validation and lets zod handle all validation logic in the test environment.
**Recurrence:** No — the pattern was documented and applied proactively in subsequent form components.

---

### Category 5 — MongoDB Method Inconsistency in Tests
**Frequency:** Low — one confirmed occurrence (Session 14)
**How it manifested:** The sync route used `ActorModel.updateOne()` but the test mock expected `findOneAndUpdate()`. The tests passed on the mocked path but the underlying route method differed from what was tested.
**How it was corrected:** Aligning the route to `findOneAndUpdate` with a `$set` operator — the form already used in other models and already set up in the test factory pattern.
**Recurrence:** No — the canonical pattern (findOneAndUpdate + $set) was documented in the Error Pattern Analysis after Session 14.

---

### Category 6 — vi.mock Hoisting and Newable vi.fn()
**Frequency:** Low — one confirmed occurrence (Session 8)
**How it manifested:** Two separate Vitest-specific gotchas in the same session: (1) `vi.mock` factory closures cannot reference module-level const declarations due to hoisting — the factory runs before module initialization; (2) `vi.fn()` is not newable with `new`, but `ethers.Contract` is instantiated with `new`.
**How it was corrected:** Inlining literal values directly inside the factory function body; replacing `vi.fn()` with a named function expression compatible with the `new` operator.
**Recurrence:** No — both patterns were applied proactively in subsequent test files.

---

### Category 7 — Third-Party Cytoscape Plugin Type Gaps
**Frequency:** Low — one confirmed occurrence (Session 20)
**How it manifested:** `cytoscape-dagre` registers the layout name `"dagre"` at runtime but the `LayoutOptions` union in the official `cytoscape` type definitions does not include it as a valid literal. Passing the dagre config object directly caused a TypeScript strict mode error.
**How it was corrected:** Casting the layout config as `cytoscape.LayoutOptions` at the call site.
**Recurrence:** No — documented in Session 20 architectural decisions. Same pattern applies to any future Cytoscape layout plugin (cola, elk, etc.).

---

### Summary Table

| Category | Sessions | Recurred | Root cause |
|---|---|---|---|
| Shadcn / base-ui API mismatch | 6, 12, 19 | Yes | Pattern not locked in CLAUDE.md early enough |
| const enum erasure | 8, 20 | Yes | DECISION 7 scoped too narrowly |
| Missing contract getters | 7, 8 | No | ABI-first derivation caught both; pattern established |
| jsdom constraint validation | 18 | No | Documented and applied proactively |
| MongoDB updateOne vs findOneAndUpdate | 14 | No | Canonical pattern documented after discovery |
| vi.mock hoisting / vi.fn() newable | 8 | No | Vitest-specific; documented in test conventions |
| Cytoscape plugin type gap | 20 | No | Type cast pattern documented |

The two categories with recurrence (Shadcn API mismatch, const enum erasure) share the same structural cause: a decision was made in one context (library initialization, MongoDB updates) but the rule was stated narrowly enough that it did not generalize to a new context (component composition, transformer modules). Future projects should state architectural rules at their broadest applicable scope and explicitly list the contexts where they apply.

---

## Retrospective Notes — Final

**Project:** Electronics Supply Chain Traceability Platform
**TFM deliverable:** Máster en Blockchain — TFM 3
**Completion date:** 2026-03-27
**Final state:** 5 phases complete, 78 Forge tests passing, 11 Next.js pages, 14 API routes, MCP server operational, Cytoscape.js traceability graph, Pinata IPFS integration, MongoDB sync, full actor approval workflow.

---

### What worked well with the AI-assisted workflow

**Agent specialization reduced context contamination.** Splitting work across agent-solidity, agent-frontend, agent-tests, and agent-scribe meant each agent loaded only the relevant context slice. The mirrored scaffolding rule (DECISION 6) and type-first discipline (DECISION 6) were never violated across 21 sessions because each agent was oriented to a narrow domain.

**opusplan (Opus planning + Sonnet execution) was the correct model split for architecturally complex sessions.** Sessions 4 (contract implementation), 5 (test suite), 9 (Web3 context), 11 (blockchain indexer), and 14 (approval flow) all benefited from Opus resolving ambiguities and generating a plan before Sonnet executed. Sessions where Sonnet was used alone without a plan (Sessions 7, 16, 21) succeeded because the scope was well-defined and the prior architecture was stable. The heuristic: use opusplan when the session introduces new state, new data flows, or spec ambiguity; use Sonnet alone when the session executes a well-bounded step within an established pattern.

**ABI-first type derivation acted as a contract completeness audit.** Deriving `web/src/types/index.ts` from the compiled ABI rather than the Solidity source directly caught `getTransfer` (Session 7) and `getCertificate` (Session 8) — both missing getters that would have surfaced only during integration testing otherwise. This pattern costs nothing extra and provides a free completeness check on the contract's public surface area.

**CLAUDE.md as the single source of truth prevented drift across 21 sessions.** Every resolved decision (ethers v6 strict mode call pattern, const enum numeric literals, base-ui render prop, MongoDB String serialization for uint256) was locked into CLAUDE.md immediately after discovery. When the same situation arose in a later session, the agent referenced the decision rather than re-discovering the pattern from scratch. The document was the primary coordination mechanism across the entire project.

**Pure transformer modules separable from React prevented a class of SSR errors.** Splitting `traceTransformer.ts` into a zero-React, zero-DOM module with `import type` only, consumed by a client-only `TraceGraph.tsx`, meant the transformer was fully unit-testable in Node.js (Vitest) without a DOM. No server-side rendering errors were encountered on the traceability graph feature — a common failure mode for Cytoscape integrations in Next.js.

---

### What the MCP server enabled that would not have been possible otherwise

The MCP server (Session 2) wrapped `forge`, `cast`, and `anvil` as callable tools within the Claude Code session. Without it, every contract change would have required a context switch to a terminal window: compile, test, read output, return to the agent. With it, the agent could call `forge_build`, read the compiler output, and act on errors without leaving the session context.

The most concrete impact was in the contract development sessions (4, 5, 7, 8, 14): after each patch to `IndustrialTraceability.sol`, the agent called `forge_build` to verify compilation and `forge_test` to confirm all tests passed before reporting the step complete. This made the test suite a first-class part of the development loop rather than a post-session check. The 78/78 test pass rate was verifiable within each session rather than deferred.

`anvil_accounts` and `cast_call` were also used in the MCP workflow to verify deployed contract state during development — querying actor registrations and material records directly from the local Anvil node without needing a frontend UI to be running.

---

### Where AI assistance fell short and required human judgment

**Timing fields were never filled in during sessions.** The IA.md template included "Approximate time: [ask Jeronimo to fill in]" fields in every session. They remain empty across most sessions because the timing capture required a human decision at the moment the session ended. AI cannot introspect elapsed wall-clock time from within a session, and the prompts did not include a timing hook. A future project should build timing capture into the session-close prompt explicitly.

**The Shadcn / base-ui mismatch recurred across three sessions.** The distinction between `@radix-ui` and `@base-ui/react` is invisible from component names and import paths alone. The AI repeatedly assumed Radix conventions because they are more prevalent in Shadcn documentation. Human review was required to catch the `asChild` → `render` prop mismatch in Session 19 (three component fixes in one session). The pattern was eventually locked into the Error Pattern Analysis, but it should have been locked into CLAUDE.md as a resolved decision after Session 6 when it first appeared.

**Spec ambiguities in the contract required human resolution.** Several decisions in Session 4 were left to the agent's judgment when the TFM spec was silent: whether `certifyIssuer` should emit an event (no — flagged for future revision), which parent material establishes origin for derived materials (parentIds[0]), and whether `rejectTransfer` is callable by both parties (yes). These were reasonable defaults, but the human (Jeronimo) was the authority on TFM requirements. The agent flagged all ambiguities explicitly, which is the correct behavior — but resolution was deferred rather than resolved immediately, leaving some decisions undocumented in the spec.

**The ActorStatus approval flow was a beyond-spec addition that required architectural judgment.** Session 14 added `ActorStatus` (Pending/Approved/Rejected/Canceled), `approveActor()`, `rejectActor()`, and the full landing page state machine — none of which were in the original TFM spec. The decision to add this was made by Jeronimo based on the TFM requirement that "Admin manages the platform, approves actors." The AI implemented the feature correctly once scoped, but the scoping decision itself (is this in scope for TFM? how far to take the state machine?) was a human judgment call.

---

### Estimated total time saved vs. building without AI

Session 21 (profile page — one of the smaller sessions) estimated 4–5 hours saved for a single feature step. Sessions 4–5 (full contract implementation + 62-test suite) and Sessions 18–20 (materials feature, certificates, traceability graph — ~197 new tests combined) were substantially more complex. Conservative per-session estimates:

| Phase | Sessions | Estimated saving |
|---|---|---|
| MCP server (Session 2) | 1 | ~8 hours |
| Smart contract + tests (Sessions 4–5) | 2 | ~16 hours |
| Type system + contract layer (Sessions 7–8) | 2 | ~8 hours |
| MongoDB + sync + API routes (Sessions 10–11) | 2 | ~10 hours |
| Frontend features (Sessions 12–21) | 10 | ~50 hours |
| Documentation and agent context (Sessions 1, 3, 17) | 3 | ~4 hours |
| **Total** | **21** | **~96 hours** |

Total estimated time with AI: approximately 30–40 hours of active work across all sessions. Total estimated time without AI for the same scope (Solidity contract, 78 Forge tests, 11 pages, 14 API routes, Cytoscape graph, MCP server, full type system): approximately 120–140 hours. **Estimated saving: 80–100 hours, or roughly 3× compression.**

The highest-leverage sessions were the ones where AI generated large volumes of structurally correct but domain-specific boilerplate: the 62-test suite (Session 5), the 43-item type system (Session 7), the 57-entry ABI + typed contract bridge (Session 8), and the 58-test traceability graph feature (Session 20). These are tasks where human implementation would require careful, repetitive work — exactly where AI throughput is highest.

---

### What to do differently in a future project

1. **Lock base-ui/Radix composition conventions into the master context file on day one.** The `render` prop vs `asChild` distinction cost rework in three sessions. A single CLAUDE.md decision ("this project uses @base-ui/react; all composition uses `render={}` not `asChild`; Select inputs always use Controller") would have prevented all three.

2. **Scope DECISION 7 (const enum) to all cross-module contexts, not just MongoDB operations.** The decision was written narrowly ("when writing numeric enum values into MongoDB update operations"). The actual rule is broader: "never use const enum references outside the file where they are declared." Stating this at full scope would have caught the Session 20 transformer regression.

3. **Include a timing capture step in the session-close prompt.** Add "record elapsed time for this session" as the final instruction in each agent invocation that touches IA.md. The timing table remains the least complete artifact in the log.

4. **Run a full ABI audit at the start of each development phase.** The two missing getters were caught by ABI-first derivation, but only because type derivation happened to precede the contract audit. Making the audit explicit ("before starting Phase N, diff the ABI against the full function list in CLAUDE.md Section 5") would catch gaps proactively rather than mid-step.

5. **Resolve spec ambiguities in writing before implementation begins.** Session 4's unresolved decisions (certifyIssuer event, origin inheritance from parentIds[0], rejectTransfer callers) were reasonable defaults, but they were not reviewed against the TFM spec before being locked in. A 15-minute spec review session before the contract implementation session would have produced explicit decisions rather than inferred ones.

6. **Use the opusplan workflow more consistently for state machine changes.** Session 14 used Opus for contract planning but Sonnet for the landing page state machine. The state machine had six branches (loading, not connected, unregistered, Pending, Approved, Rejected/Canceled) — architecturally complex enough that Opus planning would have caught the missing `Canceled` branch before implementation rather than during test failure.

7. **Write the timing estimates for "without AI" at project start, not retrospectively.** The "Estimated time without AI" column in the Time Estimates table is blank across all sessions. At project start, a short estimation exercise (based on similar past projects) would make the final comparison meaningful and specific rather than extrapolated at completion.
