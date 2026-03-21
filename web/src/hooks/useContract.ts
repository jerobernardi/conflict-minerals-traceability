"use client";

/**
 * web/src/hooks/useContract.ts
 *
 * Returns a typed contract instance using current wallet state.
 *
 * Priority order:
 *   1. Signer — full read + write access when wallet is connected
 *   2. Provider — read-only access when wallet is connected but signer unavailable
 *   3. Fallback JsonRpcProvider — read-only access to public contract data
 *      even when no wallet is connected (used for public traceability views)
 *
 * The returned instance is memoized — it only changes when signer or provider
 * change, which happens on connect/disconnect/account-switch.
 */

import { useMemo } from "react";
import { ethers } from "ethers";
import { useWallet } from "./useWallet";
import { getContract } from "@/lib/contract";
import { CONTRACT_CONFIG } from "@/contracts/config";

export function useContract(): ethers.Contract {
  const { signer, provider } = useWallet();

  const contractInstance = useMemo(() => {
    if (signer) return getContract(signer);
    if (provider) return getContract(provider);
    // Fallback: read-only provider so public pages work without MetaMask
    const fallbackProvider = new ethers.JsonRpcProvider(CONTRACT_CONFIG.rpcUrl);
    return getContract(fallbackProvider);
  }, [signer, provider]);

  return contractInstance;
}
