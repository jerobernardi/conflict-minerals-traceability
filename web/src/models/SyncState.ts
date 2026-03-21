/**
 * web/src/models/SyncState.ts
 *
 * Mongoose model for sync state documents.
 *
 * One document per contract deployment (keyed by contractAddress).
 * The /api/sync route reads this to determine which block to resume from,
 * and writes back the updated lastIndexedBlock after each successful run.
 *
 * Field shape is derived from SyncStateDocument in web/src/types/api/sync.ts.
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { SyncStateDocument } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for a SyncState record.
 */
export interface SyncStateMongoDocument
  extends SyncStateDocument,
    Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const SyncStateSchema = new Schema<SyncStateMongoDocument>(
  {
    /** The deployed contract address this sync record belongs to (unique) */
    contractAddress: { type: String, required: true, unique: true },
    /** The last block number that was fully indexed */
    lastIndexedBlock: { type: Number, required: true, default: 0 },
    /** Wall-clock timestamp of the most recent successful sync run */
    lastSyncedAt: { type: Date, required: true, default: () => new Date() },
    /** Running total of all events indexed across all sync runs */
    totalEventsIndexed: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

/**
 * Mongoose model for SyncState documents.
 *
 * The `mongoose.models.SyncState ??` guard prevents Next.js from calling
 * mongoose.model() twice on the same connection during HMR.
 */
export const SyncStateModel: Model<SyncStateMongoDocument> =
  (mongoose.models.SyncState as Model<SyncStateMongoDocument> | undefined) ??
  mongoose.model<SyncStateMongoDocument>("SyncState", SyncStateSchema);
