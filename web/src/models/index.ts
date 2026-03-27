/**
 * web/src/models/index.ts
 *
 * Barrel export for all Mongoose models.
 *
 * Import models exclusively from this file in API route handlers:
 *   import { MaterialModel, ActorModel } from "@/models"
 *
 * Never import mongoose or these models in client components.
 * Always call connectToDatabase() from "@/lib/mongodb" before using any model.
 */

export { MaterialModel } from "./Material";
export type { MaterialDocument } from "./Material";

export { ProcessModel } from "./Process";
export type { ProcessDocument } from "./Process";

export { CertificateModel } from "./Certificate";
export type { CertificateDocument } from "./Certificate";

export { ActorModel } from "./Actor";
export type { ActorDocument } from "./Actor";

export { TransferModel } from "./Transfer";
export type { TransferDocument } from "./Transfer";

export { CertificateRequestModel } from "./CertificateRequest";
export type { CertificateRequestDocument } from "./CertificateRequest";

export { SyncStateModel } from "./SyncState";
export type { SyncStateMongoDocument } from "./SyncState";
