/**
 * web/src/types/components/admin.ts
 *
 * Prop interfaces for admin panel components.
 * Re-exported from "@/types" via index.ts.
 */

import type { IMongoActor } from "@/types";

/**
 * Props for a single row in the actor management table.
 */
export interface ActorTableRowProps {
  actor: IMongoActor;
  onApprove: (address: string) => Promise<void>;
  onReject: (address: string) => Promise<void>;
  onDeactivate: (address: string) => Promise<void>;
  /** Address currently being processed — disables buttons for that row. */
  isProcessing: boolean;
}

/**
 * Props for the full actor management table.
 */
export interface ActorTableProps {
  actors: IMongoActor[];
  onApprove: (address: string) => Promise<void>;
  onReject: (address: string) => Promise<void>;
  onDeactivate: (address: string) => Promise<void>;
  /** Address currently being processed — null when no action is in flight. */
  processingAddress: string | null;
}

/**
 * Props for the admin stats summary bar.
 */
export interface AdminStatsProps {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  canceled: number;
}
