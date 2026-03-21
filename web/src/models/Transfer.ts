/**
 * web/src/models/Transfer.ts
 *
 * Mongoose model for indexed Transfer documents.
 *
 * Field shape is derived from IMongoTransfer (web/src/types/index.ts Section 6).
 * All uint256 fields (id, materialId, quantity, dateCreated) are stored as
 * decimal strings to avoid int64 overflow in MongoDB.
 *
 * `status` stores the TransferStatus const enum ordinal (0–2):
 * Pending / Accepted / Rejected, stored as Number.
 *
 * Note: the on-chain Transfer struct is not returned by any ABI getter function.
 * Transfer documents are constructed by the /api/sync route from emitted events:
 *   - TransferRequested → creates the document (status = Pending)
 *   - TransferAccepted  → updates status to Accepted
 *   - TransferRejected  → updates status to Rejected
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { IMongoTransfer } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for a Transfer.
 * Omits `_id` from IMongoTransfer because Document already provides it.
 */
export interface TransferDocument
  extends Omit<IMongoTransfer, "_id">,
    Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const TransferSchema = new Schema<TransferDocument>(
  {
    /** uint256 serialized as decimal string — on-chain transfer identifier */
    id: { type: String, required: true, unique: true },
    /** address — sender wallet address */
    from: { type: String, required: true },
    /** address — recipient wallet address */
    to: { type: String, required: true },
    /** uint256 serialized as decimal string — the material being transferred */
    materialId: { type: String, required: true },
    /** uint256 serialized as decimal string */
    quantity: { type: String, required: true },
    /** uint256 Unix timestamp serialized as decimal string */
    dateCreated: { type: String, required: true },
    /** TransferStatus ordinal (0–2): Pending / Accepted / Rejected */
    status: { type: Number, required: true },
    /** block in which the TransferRequested event was emitted */
    blockNumber: { type: Number, required: true },
    /** transaction hash of the TransferRequested event */
    transactionHash: { type: String, required: true },
    /** wall-clock timestamp when this document was written to MongoDB */
    indexedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ---------------------------------------------------------------------------
// Indexes
// ---------------------------------------------------------------------------

/** Support queries like "all transfers sent by this address" */
TransferSchema.index({ from: 1 });
/** Support queries like "all pending transfers for this recipient" */
TransferSchema.index({ to: 1 });
/** Support queries like "all transfers of this material" */
TransferSchema.index({ materialId: 1 });
/** Support queries like "all pending transfers" */
TransferSchema.index({ status: 1 });

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

export const TransferModel: Model<TransferDocument> =
  (mongoose.models.Transfer as Model<TransferDocument> | undefined) ??
  mongoose.model<TransferDocument>("Transfer", TransferSchema);
