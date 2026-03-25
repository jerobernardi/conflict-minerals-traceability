"use client";

/**
 * web/src/hooks/useTransferActions.ts
 *
 * Wraps the three on-chain transfer write functions.
 * Each action function throws on failure so callers can handle errors inline,
 * while isLoading tracks in-flight state for each operation.
 *
 * DECISION 5: contract writes are delegated to typed wrappers in lib/contract.ts
 * which use contract.getFunction('methodName')(args) internally.
 */

import { useState, useCallback } from "react";
import { useWallet } from "@/hooks/useWallet";
import {
  requestTransfer as contractRequestTransfer,
  acceptTransfer as contractAcceptTransfer,
  rejectTransfer as contractRejectTransfer,
} from "@/lib/contract";
import type { UseTransferActionsResult, TransferActionState } from "@/types";

// ---------------------------------------------------------------------------
// Helper — extract a human-readable message from ethers/MetaMask errors
// ---------------------------------------------------------------------------

function parseError(err: unknown): string {
  if (err instanceof Error) {
    // MetaMask user rejection
    if (
      err.message.includes("user rejected") ||
      err.message.includes("User rejected")
    ) {
      return "Transaction rejected by user";
    }
    // Contract revert with reason string embedded in message
    const revertMatch = err.message.match(/reason="([^"]+)"/);
    if (revertMatch?.[1]) return revertMatch[1];
    return err.message;
  }
  return "Unknown error occurred";
}

// ---------------------------------------------------------------------------
// Initial state factory
// ---------------------------------------------------------------------------

function initialState(): TransferActionState {
  return { isLoading: false, error: null, txHash: null };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useTransferActions(): UseTransferActionsResult {
  const { signer } = useWallet();

  const [requestState, setRequestState] =
    useState<TransferActionState>(initialState);
  const [acceptState, setAcceptState] =
    useState<TransferActionState>(initialState);
  const [rejectState, setRejectState] =
    useState<TransferActionState>(initialState);

  // -------------------------------------------------------------------------
  // requestTransfer — throws on error so callers can chain .catch or try/catch
  // -------------------------------------------------------------------------

  const requestTransfer = useCallback(
    async (materialId: bigint, toAddress: string, quantity: bigint) => {
      if (!signer) {
        const err = "Wallet not connected";
        setRequestState({ isLoading: false, error: err, txHash: null });
        throw new Error(err);
      }
      setRequestState({ isLoading: true, error: null, txHash: null });
      try {
        const receipt = await contractRequestTransfer(
          signer,
          materialId,
          toAddress,
          quantity
        );
        setRequestState({ isLoading: false, error: null, txHash: receipt.hash });
      } catch (err) {
        const message = parseError(err);
        setRequestState({ isLoading: false, error: message, txHash: null });
        throw new Error(message);
      }
    },
    [signer]
  );

  // -------------------------------------------------------------------------
  // acceptTransfer — throws on error
  // -------------------------------------------------------------------------

  const acceptTransfer = useCallback(
    async (transferId: bigint) => {
      if (!signer) {
        const err = "Wallet not connected";
        setAcceptState({ isLoading: false, error: err, txHash: null });
        throw new Error(err);
      }
      setAcceptState({ isLoading: true, error: null, txHash: null });
      try {
        const receipt = await contractAcceptTransfer(signer, transferId);
        setAcceptState({ isLoading: false, error: null, txHash: receipt.hash });
      } catch (err) {
        const message = parseError(err);
        setAcceptState({ isLoading: false, error: message, txHash: null });
        throw new Error(message);
      }
    },
    [signer]
  );

  // -------------------------------------------------------------------------
  // rejectTransfer — throws on error
  // -------------------------------------------------------------------------

  const rejectTransfer = useCallback(
    async (transferId: bigint) => {
      if (!signer) {
        const err = "Wallet not connected";
        setRejectState({ isLoading: false, error: err, txHash: null });
        throw new Error(err);
      }
      setRejectState({ isLoading: true, error: null, txHash: null });
      try {
        const receipt = await contractRejectTransfer(signer, transferId);
        setRejectState({ isLoading: false, error: null, txHash: receipt.hash });
      } catch (err) {
        const message = parseError(err);
        setRejectState({ isLoading: false, error: message, txHash: null });
        throw new Error(message);
      }
    },
    [signer]
  );

  return {
    requestTransfer,
    requestState,
    acceptTransfer,
    acceptState,
    rejectTransfer,
    rejectState,
  };
}
