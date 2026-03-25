/**
 * web/src/types/hooks/transfers.ts
 *
 * Return type interfaces for transfer-related hooks.
 * Re-exported from "@/types" via index.ts.
 */

import type { IMongoTransfer } from "@/types";

/**
 * Return type of the useTransfers() hook.
 * Splits transfers into incoming (where `to` matches address) and outgoing
 * (where `from` matches address) after a single fetch.
 */
export interface UseTransfersResult {
  /** Transfers where the connected address is the recipient */
  incoming: IMongoTransfer[];
  /** Transfers where the connected address is the sender */
  outgoing: IMongoTransfer[];
  /** True while the /api/transfers fetch is in flight */
  isLoading: boolean;
  /** Human-readable error message — null when no error */
  error: string | null;
  /** Re-triggers the fetch */
  refetch: () => void;
}

/**
 * Return type of the useTransferActions() hook.
 * Each action encapsulates a single write function and its async state.
 */
export interface TransferActionState {
  /** True while the transaction is awaiting MetaMask confirmation or mining */
  isLoading: boolean;
  /** Human-readable error from MetaMask rejection or contract revert — null otherwise */
  error: string | null;
  /** Transaction hash after the transaction is successfully mined — null before */
  txHash: string | null;
}

export interface UseTransferActionsResult {
  /** Initiates a transfer request on-chain */
  requestTransfer: (
    materialId: bigint,
    toAddress: string,
    quantity: bigint
  ) => Promise<void>;
  requestState: TransferActionState;

  /** Accepts an incoming pending transfer */
  acceptTransfer: (transferId: bigint) => Promise<void>;
  acceptState: TransferActionState;

  /** Rejects an incoming pending transfer */
  rejectTransfer: (transferId: bigint) => Promise<void>;
  rejectState: TransferActionState;
}
