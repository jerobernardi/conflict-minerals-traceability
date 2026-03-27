/**
 * web/src/models/CertificateRequest.ts
 *
 * Mongoose model for off-chain certificate request documents.
 *
 * This is NOT an on-chain entity. It represents a queue where actors request
 * certificates for their materials and Certifiers approve or reject them.
 *
 * Field shape is derived from IMongoCertificateRequest (web/src/types/index.ts).
 *
 * `status` stores the CertificateRequestStatus const enum ordinal (0–2):
 * Pending / Approved / Rejected, stored as Number.
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import type { IMongoCertificateRequest } from "@/types";

// ---------------------------------------------------------------------------
// Document interface
// ---------------------------------------------------------------------------

/**
 * Mongoose Document type for a CertificateRequest.
 * Omits `_id` from IMongoCertificateRequest because Document already provides it.
 */
export interface CertificateRequestDocument
  extends Omit<IMongoCertificateRequest, "_id">,
    Document {}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const CertificateRequestSchema = new Schema<CertificateRequestDocument>(
  {
    /** On-chain material ID (decimal string) */
    materialId: { type: String, required: true },
    /** Wallet address of the actor requesting the certificate */
    requesterAddress: { type: String, required: true, lowercase: true },
    /** CertificateType enum ordinal (0–7) */
    certificateType: { type: Number, required: true },
    /** Free-text notes from the requester */
    notes: { type: String, default: "" },
    // CertificateRequestStatus.Pending = 0
    /** CertificateRequestStatus ordinal (0–2): Pending / Approved / Rejected */
    status: { type: Number, required: true, default: 0 },
    /** Wallet address of the Certifier who reviewed the request */
    reviewerAddress: { type: String, default: null, lowercase: true },
    /** Reason for rejection — null unless rejected */
    rejectionReason: { type: String, default: null },
    /** On-chain certificate ID (decimal string) assigned upon approval */
    certificateId: { type: String, default: null },
    /** ISO timestamp of document creation */
    createdAt: { type: String, default: () => new Date().toISOString() },
    /** ISO timestamp of last modification */
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ---------------------------------------------------------------------------
// Indexes
// ---------------------------------------------------------------------------

/** Support queries like "all requests from this actor" */
CertificateRequestSchema.index({ requesterAddress: 1 });
/** Support queries like "all pending requests" */
CertificateRequestSchema.index({ status: 1 });
/** Support queries like "all requests for this material" */
CertificateRequestSchema.index({ materialId: 1 });

// ---------------------------------------------------------------------------
// Model (singleton guard for Next.js hot reload)
// ---------------------------------------------------------------------------

export const CertificateRequestModel: Model<CertificateRequestDocument> =
  (mongoose.models.CertificateRequest as Model<CertificateRequestDocument> | undefined) ??
  mongoose.model<CertificateRequestDocument>("CertificateRequest", CertificateRequestSchema);
