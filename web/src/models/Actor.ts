/**
 * web/src/models/Actor.ts
 *
 * Mongoose model for indexed Actor documents.
 *
 * Field shape is derived from IMongoActor (web/src/types/index.ts Section 6).
 * IMongoActor extends IActor directly — IActor has no bigint fields, so no
 * string-serialization of uint256 values is needed here. The only numeric
 * serialization concern is `role`, which stores the ActorRole const enum
 * ordinal (0–7) as a Number.
 *
 * `actorAddress` is the primary domain identifier for an actor. It carries a
 * unique index so upserts in the /api/sync route can use it as the filter key.
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { IMongoActor } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for an Actor.
 * Omits `_id` from IMongoActor because Document already provides it.
 */
export interface ActorDocument extends Omit<IMongoActor, "_id">, Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const ActorSchema = new Schema<ActorDocument>(
  {
    /** address — wallet address of the registered actor; primary domain key */
    actorAddress: { type: String, required: true, unique: true },
    /** human-readable name of the actor or organization */
    name: { type: String, required: true },
    /** ActorRole ordinal (0–7): None / Extractor / Smelter / … */
    role: { type: Number, required: true },
    /** geographic location of the actor */
    location: { type: String, required: true },
    /** false after deactivateActor() is called */
    isActive: { type: Boolean, required: true },
    /**
     * ActorStatus ordinal: 0=Pending, 1=Approved, 2=Rejected, 3=Canceled.
     * Set to 0 on ActorRegistered, updated by ActorApproved / ActorRejected events.
     */
    status: { type: Number, required: true, default: 0 },
    /** true after certifyIssuer() is called by admin */
    isCertifiedIssuer: { type: Boolean, required: true },
    /** block in which the ActorRegistered event was emitted */
    blockNumber: { type: Number, required: true },
    /** transaction hash of the ActorRegistered event */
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

/**
 * actorAddress carries a unique constraint defined inline on the field above.
 * The additional indexes below support admin table queries.
 */

/** Support queries like "all Extractors" or "all Certifiers" */
ActorSchema.index({ role: 1 });
/** Support queries like "all active actors" */
ActorSchema.index({ isActive: 1 });

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

export const ActorModel: Model<ActorDocument> =
  (mongoose.models.Actor as Model<ActorDocument> | undefined) ??
  mongoose.model<ActorDocument>("Actor", ActorSchema);
