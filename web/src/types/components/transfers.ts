/**
 * web/src/types/components/transfers.ts
 *
 * Prop interfaces for all transfer-domain UI components.
 * Re-exported from "@/types" via index.ts.
 */

import type { IMongoTransfer } from "@/types";

/**
 * Props for the TransferStatusBadge component.
 * Maps a numeric TransferStatus ordinal to a colored Shadcn Badge.
 * Uses numeric literals (DECISION 7 — const enum erased at runtime):
 *   0 = Pending, 1 = Accepted, 2 = Rejected
 */
export interface TransferStatusBadgeProps {
  /** Numeric TransferStatus ordinal: 0=Pending, 1=Accepted, 2=Rejected */
  status: number;
}

/**
 * Props for the InboxTable component.
 * Shows pending incoming transfers with accept/reject action buttons.
 */
export interface InboxTableProps {
  transfers: IMongoTransfer[];
  /** Called when the user clicks Accept on a transfer row */
  onAccept: (id: string) => void;
  /** Called when the user clicks Reject on a transfer row */
  onReject: (id: string) => void;
  /** The transfer ID currently being processed — disables all action buttons */
  pendingId: string | null;
}

/**
 * Props for the OutgoingTable component.
 * Displays a read-only history of transfers initiated by the connected actor.
 */
export interface OutgoingTableProps {
  transfers: IMongoTransfer[];
}

/**
 * Props for the RequestTransferForm component.
 * Collects materialId, recipient address, and quantity, then calls requestTransfer.
 */
export interface RequestTransferFormProps {
  /** Called after a successful on-chain transfer request transaction */
  onSuccess: () => void;
}
