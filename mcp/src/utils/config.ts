import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Configuration for the MCP server.
 * Reads from environment variables with safe defaults for local Anvil development.
 */
export const config = {
  /** JSON-RPC URL for the local blockchain node. */
  rpcUrl: process.env.RPC_URL ?? "http://localhost:8545",

  /**
   * Path to the sc/ directory containing Foundry contracts.
   * Resolved relative to the mcp/ package root (two levels up from utils/).
   */
  scDir: process.env.SC_DIR ?? path.resolve(__dirname, "..", "..", "..", "sc"),

  /**
   * Default deployer private key. Anvil account #0 -- safe for local dev only.
   * NEVER use this on mainnet or with real funds.
   */
  defaultPrivateKey:
    process.env.DEPLOY_PRIVATE_KEY ??
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
};
