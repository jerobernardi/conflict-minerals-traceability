/**
 * web/src/types/api/sync.ts
 *
 * Type definitions for the /api/sync route and SyncState model.
 *
 * IMPORTANT: This file must NOT import from "@/types" or "@/types/index" to
 * avoid a circular dependency (index.ts re-exports this file).
 */

/**
 * Shape of a SyncState document as stored in MongoDB.
 * One document per contract deployment, identified by contractAddress.
 * Tracks the last indexed block so the /api/sync route can resume
 * without re-processing events from genesis.
 */
export interface SyncStateDocument {
  /** The deployed contract address this sync record belongs to */
  contractAddress: string;
  /** The last block number that was fully indexed */
  lastIndexedBlock: number;
  /** Wall-clock timestamp of the most recent successful sync run */
  lastSyncedAt: Date;
  /** Running total of all events indexed across all sync runs */
  totalEventsIndexed: number;
}

/**
 * Data shape returned by a successful GET /api/sync response.
 * Wrapped in ApiResponse<SyncResult> at the route level.
 */
export interface SyncResult {
  /** Total events processed during this sync run */
  synced: number;
  /** The block number the chain head was at when this run completed */
  lastBlock: number;
}
