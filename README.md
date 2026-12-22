# Conflict Minerals Traceability

[![CI](https://github.com/jerobernardi/conflict-minerals-traceability/actions/workflows/ci.yml/badge.svg)](https://github.com/jerobernardi/conflict-minerals-traceability/actions/workflows/ci.yml)

Traces minerals from the mine to the finished electronic product, with custody and compliance certificates recorded on Ethereum.

Master's thesis in blockchain development by Jeronimo Bernardi: a Solidity contract, a Next.js app and an MCP server for Foundry.

![Traceability graph of an EV battery pack back to two cobalt mines](docs/assets/03-trace.png)

## The problem

Tin, tantalum, tungsten and gold can finance armed groups in the regions where they are mined. Since 1 January 2021, [Regulation (EU) 2017/821](https://eur-lex.europa.eu/eli/reg/2017/821/oj) requires EU importers of these minerals and metals to carry out supply chain due diligence. Cobalt is not covered by that regulation, but it raises similar sourcing concerns and is part of the demo data.

The evidence usually travels as documents between companies that do not share a system, so it is hard to check whether a certificate was altered, revoked or belongs to another batch.

This project records each batch, transformation, change of custody and certificate on-chain. Anyone can walk a product back to its origin and compare a PDF certificate with the hash its issuer registered. The contract proves who recorded what and when; it cannot prove that the statement about the physical world is true.

## How it works

```mermaid
flowchart LR
    Actor([Supply chain actor]) --> UI[Next.js app]
    UI -- "signs with MetaMask" --> SC[IndustrialTraceability.sol]
    UI -- "certificate PDF" --> UP["/api/upload"]
    UP --> IPFS[(IPFS via Pinata)]
    SC -- "events, polled by /api/sync" --> DB[(MongoDB index)]
    DB --> API[API routes] --> UI
    SC -- "lineage query" --> API
    Dev([AI coding agent]) --> MCP[MCP server] -- "forge, cast, anvil" --> SC
```

1. An actor registers with a role (extractor, smelter, manufacturer, OEM, distributor, certifier or auditor) and the admin approves it.
2. Approved actors create batches and derive new materials from the ones they own, which builds a graph of parents and children.
3. Custody changes in two steps: the owner requests a transfer and the recipient accepts or rejects it.
4. A certified issuer uploads a PDF to IPFS and registers its SHA-256 hash, CID and expiry date. It can later revoke the certificate with a reason.

The chain is the source of truth. MongoDB is an index for fast lists and can be rebuilt from events at any time.

More detail: [architecture](docs/arquitectura.md) and [data flow](docs/flujo-datos.md), [security notes](docs/security.md).

## Stack

| Part | Technology |
|---|---|
| [`sc/`](sc) | Solidity 0.8.30, Foundry |
| [`web/`](web) | Next.js 16, TypeScript (strict), ethers v6, Tailwind CSS, shadcn/ui, Cytoscape.js, MongoDB with Mongoose, Pinata |
| [`mcp/`](mcp) | MCP server that exposes `forge`, `cast` and `anvil` to AI agents |

## Quickstart

You need [Foundry](https://getfoundry.sh), Node.js 22, a MongoDB instance and MetaMask. With Docker, MongoDB is one command:

```bash
docker run -d --name minerals-mongo -p 127.0.0.1:27017:27017 mongo:7
```

Then:

```bash
git clone https://github.com/jerobernardi/conflict-minerals-traceability.git
cd conflict-minerals-traceability
./setup.sh      # starts Anvil, deploys the contract, writes web/.env.local, starts the app
./seed.sh       # loads 6 actors, 10 materials, 10 transfers and 7 certificates
```

Open http://localhost:3000, add the Anvil network to MetaMask (RPC `http://127.0.0.1:8545`, chain ID 31337) and import one of the [test accounts](docs/test-accounts.md). `./teardown.sh` stops what `setup.sh` started. Set `ANVIL_PORT` and `WEB_PORT` if the default ports are taken.

Uploading certificate PDFs also needs Pinata keys in `web/.env.local`; everything else works without them.

<details>
<summary>Step by step, without the scripts</summary>

```bash
# Terminal 1
anvil

# Terminal 2: build and deploy with Anvil's public account 0 (local testing only)
cd sc
forge install foundry-rs/forge-std@v1.15.0 --no-git
export PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast

cd ../web
npm ci
cp .env.local.example .env.local   # set NEXT_PUBLIC_CONTRACT_ADDRESS to the deployed address
npm run dev
```

</details>

## Tests

```bash
cd sc  && forge test                                        # 99 tests
cd web && npm run lint && npm run typecheck && npm test     # 603 tests
```

The contract suite includes fuzz tests and stateful invariants, such as "only the current owner can hand over a material". Coverage of the contract is 99.6% of lines and 97.1% of branches. CI runs both suites and the production build.

## Screenshots

| | |
|---|---|
| ![Dashboard](docs/assets/01-dashboard.png) | ![Actor approval](docs/assets/02-admin-actor-management.png) |
| Dashboard | Actor approval by the admin |
| ![Actor registration](docs/assets/02-actor-registration.png) | ![Certificates](docs/assets/05-certification.png) |
| Actor registration | Certificates |

The companies, batches and certificates shown are demo data. They do not describe real business relationships.

## Sepolia deployment

[`0x52Bc340e1C739CEC8B6cb943e58251DEd1D6Bd6a`](https://sepolia.etherscan.io/address/0x52Bc340e1C739CEC8B6cb943e58251DEd1D6Bd6a)

This is the version delivered for the thesis (commit `6b4f668`). It does not include the later fixes listed in the [security notes](docs/security.md), and its source is not verified on Etherscan yet. To verify it:

```bash
git checkout 6b4f668
cd sc
forge verify-contract 0x52Bc340e1C739CEC8B6cb943e58251DEd1D6Bd6a \
  src/IndustrialTraceability.sol:IndustrialTraceability \
  --chain sepolia --compiler-version 0.8.30 \
  --num-of-optimizations 200 --evm-version prague \
  --etherscan-api-key "$ETHERSCAN_API_KEY" --watch
```

## Limitations and future work

- **Not production ready.** The contract has had no external audit and the API has no authentication. See the [security notes](docs/security.md).
- **Polling indexer.** `/api/sync` scans events on demand, so lists can lag behind the chain. A dedicated indexer or a WebSocket listener would fix it.
- **No upgradeability.** A fix requires a new deployment, and there is no migration path for existing data.
- **No mass balance.** The contract does not check that the output of a process is consistent with its inputs across the graph, or consume parent materials.
- **Roles are only partly enforced on-chain.** Any approved actor can create materials; only certificate issuance is restricted.
- **Single admin key** that approves every actor. A multisig or a consortium vote would remove that point of trust.
- **No end-to-end tests.** Web tests mock the wallet, the contract and the database.

## Credits

Inspired by TimberChain, a timber supply chain traceability project, adapted here to minerals and electronics.

Built with AI assistance, which the Master's programme asked to document: see [docs/ai-workflow](docs/ai-workflow/README.md).

## License

[MIT](LICENSE)
