/**
 * web/src/types/context/web3.ts
 *
 * Shape of the value exposed by Web3Context and consumed by useWallet().
 * Imported in Web3Context.tsx and useWallet.ts via "@/types".
 */

import type { ethers } from "ethers";

export interface Web3ContextValue {
  /** ethers v6 BrowserProvider wrapping window.ethereum — null when disconnected */
  provider: ethers.BrowserProvider | null;
  /** JsonRpcSigner for the connected account — null when disconnected */
  signer: ethers.JsonRpcSigner | null;
  /** Checksummed wallet address — null when disconnected */
  address: string | null;
  /** Numeric chain ID of the currently selected network — null when disconnected */
  chainId: number | null;
  /** True when provider, signer, and address are all set */
  isConnected: boolean;
  /** True while the MetaMask connection request is in flight */
  isConnecting: boolean;
  /** Human-readable error message from the last failed connect attempt — null otherwise */
  error: string | null;
  /** Initiates a MetaMask connection request */
  connect: () => Promise<void>;
  /** Clears all wallet state and removes the persisted address from localStorage */
  disconnect: () => void;
}
