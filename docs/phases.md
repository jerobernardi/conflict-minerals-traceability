# Development Phases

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
Screenshots → Mermaid diagrams → README completion → `docs/ai-workflow/IA.md` retrospective → video recording
