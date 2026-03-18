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
| Smart contract | | | 2 (reopened for minor patch in Step 1) |
| Tests | | | 1 |
| Frontend | | | 2 so far (Steps 0-1 complete) |
| MCP | | | |
| Documentation | | | |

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
**AI first attempt quality:** ✅ Correct on first attempt — compiled clean with zero errors or warnings.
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
**AI first attempt quality:** ✅ 62/62 passing on first run — no rework required.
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
**AI first attempt quality:** ⚠️ Needed 1 iteration — Shadcn 4.x breaking changes required agent to adapt (toast→sonner, form component removed)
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
**AI first attempt quality:** ✅ Correct on first attempt — types derived cleanly from ABI with no iteration needed. Contract gap (missing getter) was caught as a direct consequence of the ABI-first derivation process, not an AI error.
**Errors observed:**
- Missing `getTransfer()` getter: The contract had no public getter for individual transfers. Surfaced when deriving the ITransfer interface from the ABI — the function was absent. Patched in `IndustrialTraceability.sol`, two new tests added, 64/64 passing.
- `ICertificate.issuer` vs `ICertificateIssuedEvent.issuerAddress` naming collision risk: Both fields represent certificate issuance but carry different types (string org name vs wallet address). Documented in JSDoc on both interfaces. No code change required. Frontend Step 12 (certificate detail view) must display both fields distinctly.
**Architectural decisions made this session:**
- Types in `web/src/types/index.ts` are derived from the compiled ABI, not from reading the Solidity source directly. This makes the type file a completeness check on the contract surface area.
- `getTransfer(uint256)` added as a required public getter — transfer queries from the frontend must go through this function.
**Approximate time:** [Jeronimo to fill in]
**AI time saving estimate:** [Jeronimo to fill in]

---

## Error Pattern Analysis

**Phase 1 (Sessions 1-3 — MCP + scaffolding):** No significant AI errors recorded for the MCP server and project bootstrap phases.

**Phase 2 (Sessions 4-5 — Smart contract + tests):** Zero AI errors across both contract and test generation. Claude Opus 4.6 in plan mode proved effective for contract implementation — Opus resolved all spec ambiguities in the planning phase, and Sonnet executed cleanly without corrections. Suggest using Opus plan mode for all future contract-related work.

**Phase 3 Step 0 (Session 6 — Frontend initialization):** Shadcn 4.x has breaking changes vs documentation — toast replaced by sonner, form component removed. When initializing Shadcn in future projects verify component availability in current version before including in install list. Agent adapted correctly without requiring a second full pass.

**Phase 3 Step 1 (Session 7 — Type system):** Deriving frontend types from the compiled ABI rather than the Solidity source caught a missing contract getter (`getTransfer`) that would not have been visible until Step 11 integration testing. ABI-first type derivation acts as a contract completeness check — the absence of a function in the ABI is immediately visible when writing typed call sites, whereas reading source code can give a false sense of coverage. Recommend this pattern as standard practice for all future projects where a frontend consumes a Solidity contract.

---

## Chat References

- Session 4 chat log: [not yet exported]
- Session 5 chat log: [not yet exported]

---

## Retrospective Notes

[To be written at project completion — Phase 6]
