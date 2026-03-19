/**
 * web/src/contracts/config.ts
 *
 * Contract deployment configuration.
 * All values are read from environment variables — nothing is hardcoded here.
 *
 * Required .env.local keys:
 *   NEXT_PUBLIC_CONTRACT_ADDRESS — deployed contract address (0x...)
 *   NEXT_PUBLIC_CHAIN_ID         — target chain ID (default: 31337 for Anvil)
 *   NEXT_PUBLIC_RPC_URL          — JSON-RPC endpoint (default: http://localhost:8545)
 *   NEXT_PUBLIC_ADMIN_ADDRESS    — admin wallet address for UI guards
 */

import { INDUSTRIAL_TRACEABILITY_ABI } from "./abi";

export const CONTRACT_CONFIG = {
  address: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`,
  chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 31337),
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? "http://localhost:8545",
  adminAddress: process.env.NEXT_PUBLIC_ADMIN_ADDRESS as `0x${string}`,
  abi: INDUSTRIAL_TRACEABILITY_ABI,
} as const;

export type ContractAddress = typeof CONTRACT_CONFIG.address;

/**
 * Runtime guard — only runs in browser context (never during SSR/build).
 * Emits a clear warning if the contract address is missing or is the default
 * placeholder, so developers get an actionable message instead of a silent
 * ethers error deep in the call stack.
 */
if (
  typeof window !== "undefined" &&
  (!CONTRACT_CONFIG.address || CONTRACT_CONFIG.address === "0x")
) {
  console.warn(
    "CONTRACT_CONFIG: NEXT_PUBLIC_CONTRACT_ADDRESS is not set. " +
      "Deploy the contract and update .env.local."
  );
}
