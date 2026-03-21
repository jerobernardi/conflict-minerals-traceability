/**
 * web/src/models/Process.ts
 *
 * Mongoose model for indexed Process documents.
 *
 * Field shape is derived from IMongoProcess (web/src/types/index.ts Section 6).
 * All uint256 fields (id, materialId, timestamp, inputQuantity, outputQuantity)
 * are stored as decimal strings to avoid int64 overflow in MongoDB.
 *
 * The `plant` field stores the Ethereum address of the facility that performed
 * the process — stored as a lowercase hex string.
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { IMongoProcess } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for a Process.
 * Omits `_id` from IMongoProcess because Document already provides it.
 */
export interface ProcessDocument extends Omit<IMongoProcess, "_id">, Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const ProcessSchema = new Schema<ProcessDocument>(
  {
    /** uint256 serialized as decimal string — on-chain process identifier */
    id: { type: String, required: true, unique: true },
    /** uint256 serialized as decimal string — material this process was applied to */
    materialId: { type: String, required: true },
    /** e.g. "Extraction", "Smelting", "Refining", "ComponentFabrication", "Assembly", "QualityCheck" */
    processType: { type: String, required: true },
    /** address — Ethereum address of the facility that performed the process */
    plant: { type: String, required: true },
    /** human-readable facility location string */
    plantLocation: { type: String, required: true },
    /** uint256 Unix timestamp serialized as decimal string */
    timestamp: { type: String, required: true },
    /** uint256 serialized as decimal string — quantity entering the process */
    inputQuantity: { type: String, required: true },
    /** uint256 serialized as decimal string — quantity exiting (≤ inputQuantity) */
    outputQuantity: { type: String, required: true },
    /** JSON string for additional process details */
    metadata: { type: String, required: true },
    /** block in which the ProcessRecorded event was emitted */
    blockNumber: { type: Number, required: true },
    /** transaction hash of the ProcessRecorded event */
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

/** Support queries like "all processes for this material" */
ProcessSchema.index({ materialId: 1 });
/** Support queries like "all processes performed at this facility" */
ProcessSchema.index({ plant: 1 });
/** Support the sync route resuming from the last indexed block */
ProcessSchema.index({ blockNumber: 1 });

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

export const ProcessModel: Model<ProcessDocument> =
  (mongoose.models.Process as Model<ProcessDocument> | undefined) ??
  mongoose.model<ProcessDocument>("Process", ProcessSchema);
