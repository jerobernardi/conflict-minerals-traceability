# Arquitectura del Sistema — Electronics Supply Chain Traceability Platform

```mermaid
graph TB
    subgraph Browser["Browser"]
        MM["MetaMask\n(window.ethereum)"]
        UI["Actor / Certifier / Auditor\n(Supply Chain Actor)"]
        UI -->|signs tx| MM
    end

    subgraph NextJS["Next.js App  (web/)  — App Router"]
        Pages["Pages & Components\n(Tailwind CSS + Shadcn UI)"]
        Hooks["useContract / useWallet / useActorRole\n(React Context API)"]
        EthersV6["ethers.js v6\n(BrowserProvider · Contract)"]
        APIRoutes["Route Handlers  (web/src/app/api/)"]
        SyncRoute["/api/sync\n(queryFilter polling)"]
        UploadRoute["/api/upload\n(PDF → Pinata)"]
        Mongoose["Mongoose ODM\n(web/src/lib/mongodb.ts)"]

        Pages --> Hooks
        Hooks --> EthersV6
        Pages --> APIRoutes
        APIRoutes --> SyncRoute
        APIRoutes --> UploadRoute
        APIRoutes --> Mongoose
        SyncRoute --> EthersV6
    end

    subgraph Blockchain["Blockchain"]
        Contract["IndustrialTraceability.sol\n(Solidity ^0.8.20 · custom access control)"]
        AnvilSepolia["Anvil  localhost:8545  Chain ID 31337\n─────────────────────────\nSepolia  (production submission)"]
        Contract --- AnvilSepolia
    end

    subgraph Storage["Storage"]
        MongoDB[("MongoDB\nelectronics-traceability\n(off-chain index)")]
        Pinata["Pinata / IPFS\n(certificate PDFs)\nipfs://CID"]
    end

    subgraph DevTooling["Dev Tooling  (dev-time only)"]
        ClaudeCode["Claude Code\n(AI coding agent)"]
        MCPServer["MCP Server  (mcp/)\nExposes forge · cast · anvil as MCP tools"]
        Forge["forge\n(build · test · deploy)"]
        Cast["cast\n(contract calls · tx inspection)"]
        Anvil["anvil\n(local node)"]

        ClaudeCode -->|MCP protocol| MCPServer
        MCPServer --> Forge
        MCPServer --> Cast
        MCPServer --> Anvil
        Anvil -->|local RPC| AnvilSepolia
    end

    %% Browser → Next.js
    MM <-->|JSON-RPC  window.ethereum| EthersV6

    %% Next.js → Blockchain (on-chain write path)
    EthersV6 -->|signed tx  registerActor · createMaterial\nrecordProcess · issueCertificate| Contract
    Contract -->|events  MaterialCreated · CertificateIssued\nActorRegistered · ProcessRecorded| EthersV6

    %% Next.js → Storage (off-chain read path)
    SyncRoute -->|queryFilter on startup + manual refresh| Contract
    SyncRoute -->|upsert indexed records| MongoDB
    Mongoose <-->|read / write| MongoDB
    UploadRoute -->|PDF binary + SHA-256 hash| Pinata
    Pinata -->|ipfs://CID| UploadRoute
    UploadRoute -->|CID stored in tx calldata| Contract
```

## Data Paths

**On-chain write path.**
When a supply chain actor (Extractor, Smelter, Manufacturer, OEM, Certifier, etc.) submits a
transaction — registering a mineral batch, recording a process, or issuing a conflict-free
certificate — MetaMask signs the payload in the browser and `ethers.js v6` relays it to
`IndustrialTraceability.sol` running on Anvil (local) or Sepolia (production submission).
The contract checks the caller with its own modifiers (admin, active actor, certified issuer), mutates state,
and emits a typed event (`MaterialCreated`, `CertificateIssued`, etc.) that is permanently
anchored on-chain.

**Off-chain read path.**
The `/api/sync` route polls the contract with `contract.queryFilter()` on app startup and on
manual refresh, replaying emitted events into MongoDB through the Mongoose singleton.
All dashboard pages and the traceability graph query MongoDB via `/api/` route handlers —
never from client components directly — so reads are fast and do not depend on wallet
connectivity.
Certificate PDFs follow a parallel storage path: `/api/upload` sends the file to Pinata,
receives the IPFS CID, computes a SHA-256 document hash, and both values are stored
on-chain as part of the `Certificate` struct so any actor can verify authenticity without
trusting a central authority.
