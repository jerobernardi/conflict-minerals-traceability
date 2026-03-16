# Foundry MCP Server

An MCP (Model Context Protocol) server that wraps the Foundry CLI tools (`forge`, `cast`, `anvil`) and exposes them as callable tools. This allows Claude Code to interact with the local blockchain environment programmatically during agentic coding sessions, without manual terminal switching.

This is a required academic deliverable for the Electronics Supply Chain Traceability Platform (TFM 3).

## Prerequisites

- **Node.js v20** or later
- **Foundry** installed with `forge`, `cast`, and `anvil` available in your PATH
  - Install via: `curl -L https://foundry.paradigm.xyz | bash && foundryup`
- The `sc/` directory must contain the Foundry project (contracts, tests, deploy scripts)

## Build and Start

```bash
cd mcp/
npm install
npm run build
npm start
```

For development with auto-recompilation:

```bash
npm run dev
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `RPC_URL` | `http://localhost:8545` | JSON-RPC URL for the blockchain node |
| `SC_DIR` | `../sc` (resolved to project root) | Path to the Foundry contracts directory |
| `DEPLOY_PRIVATE_KEY` | Anvil account #0 key | Private key for contract deployment |

## Tool Reference

### Forge Tools

All Forge tools run with `cwd` set to the `sc/` directory.

| Tool | Description | Parameters |
|---|---|---|
| `forge_build` | Compile all Solidity contracts. Returns compiler output. | None |
| `forge_test` | Run all Forge tests with `-vv` verbosity. | None |
| `forge_test_match` | Run tests matching a name pattern with `-vvv` verbosity. | `pattern` (string, required) |
| `forge_coverage` | Generate a coverage report for all contracts. | None |
| `forge_deploy` | Deploy contracts to Anvil via `forge script script/Deploy.s.sol --broadcast`. | `privateKey` (string, optional) |
| `forge_clean` | Remove build artifacts (`out/` and `cache/`). | None |

### Anvil Tools

Anvil tools manage a persistent child process for the local blockchain node.

| Tool | Description | Parameters |
|---|---|---|
| `anvil_start` | Start a local Anvil node. Returns RPC URL and 10 funded accounts. | None |
| `anvil_stop` | Stop the running Anvil process (SIGTERM, then SIGKILL after 3s). | None |
| `anvil_status` | Health check via HTTP POST to the RPC URL. Returns running status and block number. | None |
| `anvil_accounts` | Return the 10 default Anvil accounts with addresses and private keys. | None |
| `anvil_mine` | Mine empty blocks on the Anvil node. | `blocks` (number, default 1) |

### Cast Tools

All Cast tools append `--rpc-url` automatically from configuration.

| Tool | Description | Parameters |
|---|---|---|
| `cast_call` | Read-only contract call (`eth_call`). Returns decoded result. | `address` (string), `signature` (string), `args` (string[], optional) |
| `cast_send` | Write transaction. Returns transaction receipt. | `address` (string), `signature` (string), `args` (string[], optional), `privateKey` (string, optional) |
| `cast_balance` | Get ETH balance of an address in wei. | `address` (string) |
| `cast_logs` | Fetch emitted event logs from a contract. | `address` (string), `topic` (string, optional), `fromBlock` (string, optional), `toBlock` (string, optional) |
| `cast_tx` | Inspect a transaction by hash. | `txHash` (string) |
| `cast_receipt` | Get transaction receipt (status, gas, logs). | `txHash` (string) |
| `cast_block` | Get latest block info (number, timestamp, hash). | None |

## Claude Code MCP Configuration

Add the following to your Claude Code MCP configuration file (`.claude/mcp.json` at the project root, or `~/.claude.json` globally):

```json
{
  "mcpServers": {
    "foundry-mcp": {
      "command": "node",
      "args": ["./mcp/dist/index.js"],
      "cwd": "/Users/jeronimobernardi/Workspace/conflict-minerals-traceability"
    }
  }
}
```

## Architecture

```
mcp/src/
  index.ts              Entry point -- creates McpServer, registers tools, connects StdioServerTransport
  tools/
    forge.ts            6 tools wrapping forge CLI
    anvil.ts            5 tools managing the anvil process
    cast.ts             7 tools wrapping cast CLI
  utils/
    exec.ts             Shell executor with timeout, stdout/stderr capture, non-throwing on errors
    config.ts           Environment-based configuration with Anvil defaults
```

## Testing Tools Manually

The MCP server communicates over stdin/stdout using the MCP JSON-RPC protocol. For quick smoke testing, you can verify the server starts without errors:

```bash
echo '{}' | node dist/index.js
```

For full integration testing, use Claude Code with the MCP configuration above, then invoke tools like `forge_build` or `anvil_status` during a conversation.
