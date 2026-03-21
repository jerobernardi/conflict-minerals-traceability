/**
 * web/src/models/Material.ts
 *
 * Mongoose model for indexed Material documents.
 *
 * Field shape is derived from IMongoMaterial (web/src/types/index.ts Section 6).
 * All uint256 fields from the on-chain Material struct are stored as decimal
 * strings because MongoDB's int64 max (2^63 - 1) is smaller than Solidity's
 * uint256 max (2^256 - 1). String storage avoids silent truncation.
 *
 * The `status` field stores the MaterialStatus enum ordinal (0–5) as a Number.
 * `const enum` values erase to numeric literals at compile time, so Number
 * is the correct Mongoose type.
 *
 * The document does NOT carry MongoDB's default `__v` version key — it adds
 * no value for an append-mostly event index.
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { IMongoMaterial } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for a Material.
 * Omits `_id` from IMongoMaterial because Document already provides it.
 */
export interface MaterialDocument
  extends Omit<IMongoMaterial, "_id">,
    Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const MaterialSchema = new Schema<MaterialDocument>(
  {
    /** uint256 serialized as decimal string — on-chain material identifier */
    id: { type: String, required: true, unique: true },
    /** address — wallet address of the creating actor */
    creator: { type: String, required: true },
    /** e.g. "Cobalt", "Coltan", "Tantalum", "Gold" */
    mineralType: { type: String, required: true },
    /** mine location or facility name */
    origin: { type: String, required: true },
    /** uint256 serialized as decimal string */
    quantity: { type: String, required: true },
    /** e.g. "kg", "tons", "g" */
    unit: { type: String, required: true },
    /** uint256 Unix timestamp serialized as decimal string */
    dateCreated: { type: String, required: true },
    /** MaterialStatus ordinal (0–5) */
    status: { type: Number, required: true },
    /** uint256[] serialized as string[] — source material IDs */
    parentIds: { type: [String], default: [] },
    /** uint256[] serialized as string[] */
    certificateIds: { type: [String], default: [] },
    /** uint256[] serialized as string[] */
    processIds: { type: [String], default: [] },
    /** block in which the MaterialCreated event was emitted */
    blockNumber: { type: Number, required: true },
    /** transaction hash of the MaterialCreated event */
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

/** Support queries like "all materials created by this wallet" */
MaterialSchema.index({ creator: 1 });
/** Support queries like "all InTransit materials" */
MaterialSchema.index({ status: 1 });
/** Support queries like "all Cobalt batches" */
MaterialSchema.index({ mineralType: 1 });
/** Support the sync route resuming from the last indexed block */
MaterialSchema.index({ blockNumber: 1 });

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

/**
 * Mongoose model for Material documents.
 *
 * The `mongoose.models.Material ??` guard prevents Next.js from calling
 * mongoose.model() twice on the same connection during HMR, which would throw
 * "Cannot overwrite `Material` model once compiled."
 */
export const MaterialModel: Model<MaterialDocument> =
  (mongoose.models.Material as Model<MaterialDocument> | undefined) ??
  mongoose.model<MaterialDocument>("Material", MaterialSchema);
