/**
 * web/src/types/index.ts
 *
 * Single source of truth for all domain types used across the
 * Electronics Supply Chain Traceability Platform frontend.
 *
 * DERIVATION NOTE: All enums and interfaces in Sections 1–4 are derived
 * exclusively from the compiled ABI in
 * sc/out/IndustrialTraceability.sol/IndustrialTraceability.json.
 * Field names, types, and order match the ABI "components" arrays exactly.
 * Enum member names come from CLAUDE.md Section 5 (the ABI stores only uint8).
 *
 * No imports from ethers, React, mongoose, or any other library.
 */

import type { ActorStatus } from "./enums/userStatus";
import type { CertificateRequestStatus } from "./enums/certificateRequestStatus";

// =============================================================================
// SECTION 1 — Enums
// Numeric values are the canonical on-chain uint8 ordinal positions.
// Names are sourced from CLAUDE.md Section 5 enum definitions.
// =============================================================================

/**
 * Mirrors enum IndustrialTraceability.MaterialStatus (uint8).
 * Used in: getMaterial output, updateMaterialStatus input,
 *          MaterialStatusChanged event.
 */
export const enum MaterialStatus {
  Created = 0,
  InTransit = 1,
  Processing = 2,
  QualityCheck = 3,
  Finished = 4,
  Delivered = 5,
}

/**
 * Mirrors enum IndustrialTraceability.ActorRole (uint8).
 * Used in: getActor output, registerActor input, ActorRegistered event,
 *          NotAuthorizedRole error.
 */
export const enum ActorRole {
  None = 0,
  Extractor = 1,
  Smelter = 2,
  Manufacturer = 3,
  OEM = 4,
  Distributor = 5,
  Certifier = 6,
  Auditor = 7,
}

/**
 * Mirrors enum IndustrialTraceability.CertificateType (uint8).
 * Used in: issueCertificate input, Certificate tuple (certificateType field),
 *          CertificateIssued event.
 */
export const enum CertificateType {
  Origin = 0,
  Quality = 1,
  Sustainability = 2,
  ISO9001 = 3,
  ISO14001 = 4,
  RMI = 5,
  ITSCI = 6,
  ConflictFree = 7,
}

/**
 * Mirrors enum IndustrialTraceability.CertificateStatus (uint8).
 * Used in: Certificate tuple (status field), verifyCertificate output.
 */
export const enum CertificateStatus {
  Valid = 0,
  Expired = 1,
  Revoked = 2,
}

/**
 * Mirrors enum IndustrialTraceability.TransferStatus (uint8).
 * NOTE: The compiled ABI does not expose a getTransfer() function that returns
 * a Transfer tuple — the Transfer struct is used internally by the contract
 * but never returned directly. TransferStatus is referenced in events and
 * represented here for use in MongoDB documents and UI state.
 */
export const enum TransferStatus {
  Pending = 0,
  Accepted = 1,
  Rejected = 2,
}

// =============================================================================
// SECTION 2 — Core domain interfaces
// Derived from ABI tuple "components" arrays. Field names are exact matches.
// uint256/uint128/uintN>8 → bigint. uint8 for enums → corresponding const enum.
// address → string. bool → boolean. string → string.
// =============================================================================

/**
 * Derived from: getMaterial (output tuple), getFullTraceability (output[0] is
 * ancestors bigint[], not a Material tuple directly).
 * ABI source: getMaterial outputs[0].components
 */
export interface IMaterial {
  /** uint256 — on-chain material identifier */
  id: bigint;
  /** address — wallet address of the actor who created the material */
  creator: string;
  /** string — e.g. "Cobalt", "Coltan", "Tantalum", "Gold" */
  mineralType: string;
  /** string — mine location or facility name */
  origin: string;
  /** uint256 */
  quantity: bigint;
  /** string — e.g. "kg", "tons", "g" */
  unit: string;
  /** uint256 — Unix timestamp of creation */
  dateCreated: bigint;
  /** uint8 mapped to MaterialStatus enum */
  status: MaterialStatus;
  /** uint256[] — source material IDs (empty for raw extraction) */
  parentIds: bigint[];
  /** uint256[] */
  certificateIds: bigint[];
  /** uint256[] */
  processIds: bigint[];
}

/**
 * Derived from: getMaterialProcesses (output tuple[]), getFullTraceability
 * (output[1] processHistory).
 * ABI source: getMaterialProcesses outputs[0].components
 */
export interface IProcess {
  /** uint256 — on-chain process identifier */
  id: bigint;
  /** uint256 — the material this process was applied to */
  materialId: bigint;
  /** string — e.g. "Extraction", "Smelting", "Refining" */
  processType: string;
  /** address — facility that performed the process */
  plant: string;
  /** string — human-readable facility location */
  plantLocation: string;
  /** uint256 — Unix timestamp */
  timestamp: bigint;
  /** uint256 — quantity entering the process */
  inputQuantity: bigint;
  /** uint256 — quantity exiting (≤ inputQuantity) */
  outputQuantity: bigint;
  /** string — JSON string for additional process details */
  metadata: string;
}

/**
 * Derived from: getMaterialCertificates (output tuple[]), getFullTraceability
 * (output[2] certs).
 * ABI source: getMaterialCertificates outputs[0].components
 */
export interface ICertificate {
  /** uint256 — on-chain certificate identifier */
  id: bigint;
  /** uint256 — the material this certificate covers */
  materialId: bigint;
  /** uint8 mapped to CertificateType enum */
  certificateType: CertificateType;
  /** string — issuing organization name, e.g. "RMI", "ITSCI" */
  issuer: string;
  /** address — wallet address of the Certifier actor */
  issuerAddress: string;
  /** string — SHA-256 hex hash of the original PDF */
  documentHash: string;
  /** uint256 — Unix timestamp of issuance */
  issuedDate: bigint;
  /** uint256 — Unix timestamp of expiry */
  expiryDate: bigint;
  /** uint8 mapped to CertificateStatus enum */
  status: CertificateStatus;
  /** string — Pinata IPFS CID, format: "ipfs://Qm..." */
  ipfsCID: string;
}

/**
 * Derived from: getActor (output tuple).
 * ABI source: getActor outputs[0].components
 */
export interface IActor {
  /** address — wallet address of the registered actor */
  actorAddress: string;
  /** string — human-readable name of the actor or organization */
  name: string;
  /** uint8 mapped to ActorRole enum */
  role: ActorRole;
  /** string — geographic location of the actor */
  location: string;
  /** bool */
  isActive: boolean;
  /** bool — true if this actor is authorized to issue certificates on-chain */
  isCertifiedIssuer: boolean;
  /** Registration lifecycle status, read from the contract (0=Pending, 1=Approved, 2=Rejected, 3=Canceled) */
  status: ActorStatus;
}

/**
 * The Transfer struct is defined in CLAUDE.md Section 5 but is NOT returned
 * as a tuple by any ABI function (no getTransfer() function exists in the ABI).
 * This interface is derived from CLAUDE.md Section 5 struct definition and from
 * event parameters (TransferRequested, TransferAccepted, TransferRejected).
 * It is used for MongoDB documents and UI state only — not for direct ethers
 * contract call returns.
 *
 * DISCREPANCY FLAG: CLAUDE.md Section 5 defines a Transfer struct and a
 * getTransfer()-like accessor is implied, but the compiled ABI contains no
 * such function. The struct fields below match CLAUDE.md exactly; verify with
 * agent-solidity if a getter should be added to the contract.
 */
export interface ITransfer {
  /** uint256 — on-chain transfer identifier */
  id: bigint;
  /** address — sender */
  from: string;
  /** address — recipient */
  to: string;
  /** uint256 — the material being transferred */
  materialId: bigint;
  /** uint256 */
  quantity: bigint;
  /** uint256 — Unix timestamp of transfer request */
  dateCreated: bigint;
  /** uint8 mapped to TransferStatus enum */
  status: TransferStatus;
}

// =============================================================================
// SECTION 3 — Contract event interfaces
// Each interface corresponds to one ABI event entry.
// Fields match ABI inputs exactly. Ethers log metadata fields appended.
// @indexed marks params where "indexed": true in the ABI.
// =============================================================================

/**
 * ABI event: MaterialCreated
 * Emitted by: createMaterial
 */
export interface IMaterialCreatedEvent {
  /** @indexed */
  materialId: bigint;
  /** @indexed */
  creator: string;
  mineralType: string;
  origin: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: DerivedMaterialCreated
 * Emitted by: createDerivedMaterial
 */
export interface IDerivedMaterialCreatedEvent {
  /** @indexed */
  newMaterialId: bigint;
  parentIds: bigint[];
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: ProcessRecorded
 * Emitted by: recordProcess
 */
export interface IProcessRecordedEvent {
  /** @indexed */
  processId: bigint;
  /** @indexed */
  materialId: bigint;
  processType: string;
  plant: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: MaterialStatusChanged
 * Emitted by: updateMaterialStatus
 */
export interface IMaterialStatusChangedEvent {
  /** @indexed */
  materialId: bigint;
  newStatus: MaterialStatus;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: MaterialTransferred
 * Emitted by: acceptTransfer (when a transfer is accepted)
 */
export interface IMaterialTransferredEvent {
  /** @indexed */
  materialId: bigint;
  /** @indexed */
  from: string;
  /** @indexed */
  to: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: CertificateIssued
 * Emitted by: issueCertificate
 * NOTE: ABI param name is "certType" (not "certificateType") and "issuer" is
 * the issuerAddress (address type), not the organization name string.
 */
export interface ICertificateIssuedEvent {
  /** @indexed */
  certificateId: bigint;
  /** @indexed */
  materialId: bigint;
  /** uint8 mapped to CertificateType — ABI param name: "certType" */
  certType: CertificateType;
  /** address — ABI param name: "issuer" (the issuer wallet address) */
  issuer: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: CertificateRevoked
 * Emitted by: revokeCertificate
 */
export interface ICertificateRevokedEvent {
  /** @indexed */
  certificateId: bigint;
  reason: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: ActorRegistered
 * Emitted by: registerActor
 */
export interface IActorRegisteredEvent {
  /** @indexed */
  actorAddress: string;
  name: string;
  /** uint8 mapped to ActorRole */
  role: ActorRole;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: ActorDeactivated
 * Emitted by: deactivateActor
 */
export interface IActorDeactivatedEvent {
  /** @indexed */
  actorAddress: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: ActorApproved
 * Emitted by: approveActor (admin approves a pending registration)
 */
export interface IActorApprovedEvent {
  /** @indexed */
  actorAddress: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: ActorRejected
 * Emitted by: rejectActor (admin rejects a pending registration)
 */
export interface IActorRejectedEvent {
  /** @indexed */
  actorAddress: string;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: TransferRequested
 * Emitted by: requestTransfer
 */
export interface ITransferRequestedEvent {
  /** @indexed */
  transferId: bigint;
  /** @indexed */
  from: string;
  /** @indexed */
  to: string;
  materialId: bigint;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: TransferAccepted
 * Emitted by: acceptTransfer
 */
export interface ITransferAcceptedEvent {
  /** @indexed */
  transferId: bigint;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

/**
 * ABI event: TransferRejected
 * Emitted by: rejectTransfer
 */
export interface ITransferRejectedEvent {
  /** @indexed */
  transferId: bigint;
  // Ethers log metadata
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
}

// =============================================================================
// SECTION 4 — Complex view function return types
// Derived from getFullTraceability and verifyCertificate ABI outputs.
// =============================================================================

/**
 * Return type for getFullTraceability(uint256).
 * ABI outputs: [uint256[] ancestors, Process[] processHistory, Certificate[] certs]
 */
export interface IFullTraceabilityResult {
  ancestors: bigint[];
  processHistory: IProcess[];
  certs: ICertificate[];
}

/**
 * Return type for verifyCertificate(uint256).
 * ABI outputs: [bool isValid, uint8 status]
 */
export interface IVerifyCertificateResult {
  isValid: boolean;
  status: CertificateStatus;
}

// =============================================================================
// SECTION 4b — Traceability graph types
// Used by the /api/trace/[materialId] route and useTraceability() hook.
// TraceNode is a rendering-oriented projection of IMaterial.
// TraceEdge is derived from IMaterial.parentIds (one edge per parent link).
// TraceGraph is the complete payload for one material lineage.
// =============================================================================

/**
 * A single node in the traceability DAG.
 * Contains the subset of IMaterial fields needed for graph rendering and the
 * side-panel detail view. quantity is number (not bigint) because Cytoscape
 * data attributes must be JSON-serialisable without a custom replacer.
 */
export interface TraceNode {
  /** uint256 on-chain material identifier */
  materialId: bigint;
  /** e.g. "Cobalt", "Coltan", "Tantalum", "Gold" */
  mineralType: string;
  /** mine location or facility name */
  origin: string;
  /**
   * Quantity as a plain number for graph / display use.
   * Precision loss vs. bigint is acceptable — display-only.
   */
  quantity: number;
  /** e.g. "kg", "tons", "g" */
  unit: string;
  /** Drives node colour in the Cytoscape graph */
  status: MaterialStatus;
  /** Wallet address of the actor who created this material */
  creator: string;
}

/**
 * A directed edge in the traceability DAG.
 * Represents one parent→child derivation link.
 * Produced by iterating IMaterial.parentIds for each material in the graph.
 */
export interface TraceEdge {
  /** ID of the source (parent) material */
  parentId: bigint;
  /** ID of the target (derived child) material */
  childId: bigint;
}

/**
 * Complete traceability graph for a single material lineage.
 * Returned by GET /api/trace/[materialId] (after bigint deserialisation)
 * and consumed by the useTraceability() hook.
 */
export interface TraceGraph {
  /** One node per ancestor + the queried material itself */
  nodes: TraceNode[];
  /** One edge per parent→child derivation link across the full tree */
  edges: TraceEdge[];
  /** All process records across every node in the graph */
  processes: IProcess[];
  /** All certificate records across every node in the graph */
  certificates: ICertificate[];
}

// =============================================================================
// SECTION 5 — UI helper types
// Not derived from ABI. Defined here for component use.
// =============================================================================

/**
 * Human-readable labels for ActorRole enum values.
 * Used in dropdowns, badges, and tables.
 */
export const ActorRoleLabel: Record<ActorRole, string> = {
  [ActorRole.None]: "None",
  [ActorRole.Extractor]: "Extractor",
  [ActorRole.Smelter]: "Smelter",
  [ActorRole.Manufacturer]: "Manufacturer",
  [ActorRole.OEM]: "OEM",
  [ActorRole.Distributor]: "Distributor",
  [ActorRole.Certifier]: "Certifier",
  [ActorRole.Auditor]: "Auditor",
};

/**
 * Human-readable labels for MaterialStatus enum values.
 * Used in status badges and filter dropdowns.
 */
export const MaterialStatusLabel: Record<MaterialStatus, string> = {
  [MaterialStatus.Created]: "Created",
  [MaterialStatus.InTransit]: "In Transit",
  [MaterialStatus.Processing]: "Processing",
  [MaterialStatus.QualityCheck]: "Quality Check",
  [MaterialStatus.Finished]: "Finished",
  [MaterialStatus.Delivered]: "Delivered",
};

/**
 * Human-readable labels for CertificateType enum values.
 * Used in certificate form selects and detail views.
 */
export const CertificateTypeLabel: Record<CertificateType, string> = {
  [CertificateType.Origin]: "Origin",
  [CertificateType.Quality]: "Quality",
  [CertificateType.Sustainability]: "Sustainability",
  [CertificateType.ISO9001]: "ISO 9001",
  [CertificateType.ISO14001]: "ISO 14001",
  [CertificateType.RMI]: "RMI",
  [CertificateType.ITSCI]: "ITSCI",
  [CertificateType.ConflictFree]: "Conflict Free",
};

/**
 * Human-readable labels for CertificateStatus enum values.
 */
export const CertificateStatusLabel: Record<CertificateStatus, string> = {
  [CertificateStatus.Valid]: "Valid",
  [CertificateStatus.Expired]: "Expired",
  [CertificateStatus.Revoked]: "Revoked",
};

/**
 * Human-readable labels for TransferStatus enum values.
 */
export const TransferStatusLabel: Record<TransferStatus, string> = {
  [TransferStatus.Pending]: "Pending",
  [TransferStatus.Accepted]: "Accepted",
  [TransferStatus.Rejected]: "Rejected",
};

/**
 * Human-readable labels for CertificateRequestStatus enum values.
 * DECISION 7: numeric literals because const enum is erased across modules.
 * 0=Pending, 1=Approved, 2=Rejected
 */
export const CertificateRequestStatusLabel: Record<CertificateRequestStatus, string> = {
  0: "Pending",    // CertificateRequestStatus.Pending
  1: "Approved",   // CertificateRequestStatus.Approved
  2: "Rejected",   // CertificateRequestStatus.Rejected
};

/**
 * Allowed mineral types as a string union.
 * Sourced from CLAUDE.md Section 2 domain vocabulary.
 */
export type MineralType = "Cobalt" | "Coltan" | "Tantalum" | "Gold";

/**
 * Allowed material units as a string union.
 */
export type MaterialUnit = "kg" | "tons" | "g" | "units" | "m3";

// =============================================================================
// SECTION 6 — MongoDB document types
// These extend domain interfaces with indexing metadata.
// MongoDB does not support native bigint — all bigint fields are stored as
// string. Callers must convert back to bigint when passing to ethers.js.
// =============================================================================

/**
 * MongoDB-serialized version of IMaterial.
 * bigint fields are stored as decimal string to avoid MongoDB int64 overflow.
 */
export interface IMongoMaterial
  extends Omit<
    IMaterial,
    | "id"
    | "quantity"
    | "dateCreated"
    | "parentIds"
    | "certificateIds"
    | "processIds"
  > {
  /** bigint serialized as decimal string for MongoDB storage */
  id: string;
  /** bigint serialized as decimal string */
  quantity: string;
  /** bigint serialized as decimal string */
  dateCreated: string;
  /** bigint[] serialized as string[] */
  parentIds: string[];
  /** bigint[] serialized as string[] */
  certificateIds: string[];
  /** bigint[] serialized as string[] */
  processIds: string[];
  _id?: string;
  blockNumber: number;
  transactionHash: string;
  indexedAt: Date;
}

/**
 * MongoDB-serialized version of IActor.
 * IActor has no bigint fields, but includes indexing metadata.
 * `status` is persisted in MongoDB and updated by ActorApproved / ActorRejected events.
 */
export interface IMongoActor extends Omit<IActor, "status"> {
  /** Registration lifecycle status — stored in MongoDB (0=Pending, 1=Approved, 2=Rejected, 3=Canceled) */
  status: ActorStatus;
  _id?: string;
  blockNumber: number;
  transactionHash: string;
  indexedAt: Date;
}

/**
 * MongoDB-serialized version of ICertificate.
 * bigint fields are stored as decimal string.
 */
export interface IMongoCertificate
  extends Omit<
    ICertificate,
    "id" | "materialId" | "issuedDate" | "expiryDate"
  > {
  /** bigint serialized as decimal string */
  id: string;
  /** bigint serialized as decimal string */
  materialId: string;
  /** bigint serialized as decimal string */
  issuedDate: string;
  /** bigint serialized as decimal string */
  expiryDate: string;
  _id?: string;
  blockNumber: number;
  transactionHash: string;
  indexedAt: Date;
}

/**
 * MongoDB-serialized version of IProcess.
 * bigint fields are stored as decimal string.
 */
export interface IMongoProcess
  extends Omit<
    IProcess,
    | "id"
    | "materialId"
    | "timestamp"
    | "inputQuantity"
    | "outputQuantity"
  > {
  /** bigint serialized as decimal string */
  id: string;
  /** bigint serialized as decimal string */
  materialId: string;
  /** bigint serialized as decimal string */
  timestamp: string;
  /** bigint serialized as decimal string */
  inputQuantity: string;
  /** bigint serialized as decimal string */
  outputQuantity: string;
  _id?: string;
  blockNumber: number;
  transactionHash: string;
  indexedAt: Date;
}

/**
 * MongoDB-serialized version of ITransfer.
 * bigint fields are stored as decimal string.
 */
export interface IMongoTransfer
  extends Omit<
    ITransfer,
    "id" | "materialId" | "quantity" | "dateCreated"
  > {
  /** bigint serialized as decimal string */
  id: string;
  /** bigint serialized as decimal string */
  materialId: string;
  /** bigint serialized as decimal string */
  quantity: string;
  /** bigint serialized as decimal string */
  dateCreated: string;
  _id?: string;
  blockNumber: number;
  transactionHash: string;
  indexedAt: Date;
  /** Denormalized from Material — e.g. "Cobalt · Kolwezi" — populated by /api/transfers */
  materialName?: string;
}

/**
 * MongoDB document for an off-chain certificate request.
 * Not derived from the smart contract ABI — this is a purely off-chain queue
 * where actors request certificates and Certifiers approve/reject them.
 */
export interface IMongoCertificateRequest {
  /** MongoDB document ID */
  _id: string;
  /** On-chain material ID (decimal string) */
  materialId: string;
  /** Wallet address of the actor requesting the certificate (lowercase) */
  requesterAddress: string;
  /** CertificateType enum ordinal (0–7) */
  certificateType: number;
  /** Free-text notes from the requester */
  notes: string;
  /** CertificateRequestStatus ordinal: 0=Pending, 1=Approved, 2=Rejected */
  status: CertificateRequestStatus;
  /** Wallet address of the Certifier who reviewed the request — null if pending */
  reviewerAddress: string | null;
  /** Reason for rejection — null unless rejected */
  rejectionReason: string | null;
  /** On-chain certificate ID (decimal string) assigned upon approval — null otherwise */
  certificateId: string | null;
  /** ISO timestamp of document creation */
  createdAt: string;
  /** ISO timestamp of last modification */
  updatedAt: string;
}

// =============================================================================
// SECTION 7 — API response types
// ApiResponse<T> generic lives in api/responses.ts.
// Concrete named aliases stay here to avoid circular imports (they reference
// IMongoMaterial etc. which are defined above in this same file).
// We import ApiResponse so we can reference it in the aliases below, then
// re-export it for external consumers.
// =============================================================================

import type { ApiResponse } from "./api/responses";
import type { DashboardStatsResponse } from "./api/dashboard";
export * from "./api/responses";
export * from "./api/sync";
export * from "./api/dashboard";
export * from "./api/materials";
export * from "./api/trace";
// api/profile.ts is a placeholder — ProfileResponse is defined below in Section 7

/**
 * Response shape for GET /api/profile?address=0x...
 *
 * actor is null when the address has not been registered on-chain.
 * Empty arrays are valid — unregistered addresses return 200 with empty data.
 */
export interface ProfileResponse {
  /** Registered actor document, or null if address not in the index */
  actor: IMongoActor | null;
  /** Materials whose creator field matches the queried address */
  ownedMaterials: IMongoMaterial[];
  /** Materials the actor transferred away (Accepted transfers only) */
  transferredMaterials: IMongoMaterial[];
  /** Count of Certificate documents where issuerAddress === address */
  totalCertificates: number;
  /** Count of Process documents where plant === address */
  totalProcesses: number;
}

export type MaterialsApiResponse = ApiResponse<IMongoMaterial[]>;
export type MaterialByIdApiResponse = ApiResponse<IMongoMaterial>;
export type ActorsApiResponse = ApiResponse<IMongoActor[]>;
export type CertificatesApiResponse = ApiResponse<IMongoCertificate[]>;
export type SyncApiResponse = ApiResponse<{
  synced: number;
  lastBlock: number;
}>;
export type UploadApiResponse = ApiResponse<{
  cid: string;
  documentHash: string;
}>;
export type DashboardStatsApiResponse = ApiResponse<DashboardStatsResponse>;
export type TransfersApiResponse = ApiResponse<IMongoTransfer[]>;
export type TransferByIdApiResponse = ApiResponse<IMongoTransfer>;
export type ProfileApiResponse = ApiResponse<ProfileResponse>;
export type CertificateRequestsApiResponse = ApiResponse<IMongoCertificateRequest[]>;
export type CertificateRequestByIdApiResponse = ApiResponse<IMongoCertificateRequest>;

// =============================================================================
// SECTION 8 — Context and hook types
// =============================================================================

export * from "./context/web3";
export * from "./hooks/actorRole";
export * from "./hooks/materials";
export * from "./hooks/transfers";
export * from "./hooks/traceability";
export * from "./hooks/profile";
export * from "./hooks/certificateRequests";

// =============================================================================
// SECTION 9 — Component prop types
// =============================================================================

export * from "./components/layout";
export * from "./components/registration";
export * from "./components/admin";
export * from "./components/dashboard";
export * from "./components/materials";
export * from "./components/transfers";
export * from "./components/certificates";
export * from "./components/trace";

// =============================================================================
// SECTION 10 — UI-only enums (not derived from contract ABI)
// =============================================================================

export * from "./enums/userStatus";
export * from "./enums/certificateRequestStatus";
