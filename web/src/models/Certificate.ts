/**
 * web/src/models/Certificate.ts
 *
 * Mongoose model for indexed Certificate documents.
 *
 * Field shape is derived from IMongoCertificate (web/src/types/index.ts Section 6).
 * All uint256 fields (id, materialId, issuedDate, expiryDate) are stored as
 * decimal strings to avoid int64 overflow in MongoDB.
 *
 * `certificateType` stores the CertificateType const enum ordinal (0–7).
 * `status` stores the CertificateStatus const enum ordinal (0–2).
 * Both are stored as Number because const enum values erase to numeric
 * literals at TypeScript compile time.
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { IMongoCertificate } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for a Certificate.
 * Omits `_id` from IMongoCertificate because Document already provides it.
 */
export interface CertificateDocument
  extends Omit<IMongoCertificate, "_id">,
    Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const CertificateSchema = new Schema<CertificateDocument>(
  {
    /** uint256 serialized as decimal string — on-chain certificate identifier */
    id: { type: String, required: true, unique: true },
    /** uint256 serialized as decimal string — the material this certificate covers */
    materialId: { type: String, required: true },
    /** CertificateType ordinal (0–7): Origin / Quality / Sustainability / … */
    certificateType: { type: Number, required: true },
    /** issuing organization name, e.g. "RMI", "ITSCI" */
    issuer: { type: String, required: true },
    /** address — wallet address of the Certifier actor who issued this */
    issuerAddress: { type: String, required: true },
    /** SHA-256 hex hash of the original PDF document */
    documentHash: { type: String, required: true },
    /** uint256 Unix timestamp serialized as decimal string */
    issuedDate: { type: String, required: true },
    /** uint256 Unix timestamp serialized as decimal string */
    expiryDate: { type: String, required: true },
    /** CertificateStatus ordinal (0–2): Valid / Expired / Revoked */
    status: { type: Number, required: true },
    /** Pinata IPFS CID, format "ipfs://Qm…" */
    ipfsCID: { type: String, required: true },
    /** block in which the CertificateIssued event was emitted */
    blockNumber: { type: Number, required: true },
    /** transaction hash of the CertificateIssued event */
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

/** Support queries like "all certificates for this material" */
CertificateSchema.index({ materialId: 1 });
/** Support queries like "all revoked certificates" */
CertificateSchema.index({ status: 1 });
/** Support queries like "all RMI certificates" */
CertificateSchema.index({ certificateType: 1 });
/** Support queries like "all certificates issued by this address" */
CertificateSchema.index({ issuerAddress: 1 });

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

export const CertificateModel: Model<CertificateDocument> =
  (mongoose.models.Certificate as Model<CertificateDocument> | undefined) ??
  mongoose.model<CertificateDocument>("Certificate", CertificateSchema);
