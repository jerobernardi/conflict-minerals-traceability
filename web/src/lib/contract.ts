/**
 * web/src/lib/contract.ts
 *
 * The ONLY file in the entire frontend that instantiates an ethers Contract.
 * All contract reads and writes must go through the typed functions exported here.
 * No other file may import ethers Contract directly.
 *
 * Ethers v6 notes:
 * - Contract returns native BigInt for uint256 — never BigNumber.
 * - Tuple return values from view functions arrive as Result objects that
 *   behave as both arrays and objects keyed by field name. We spread them
 *   into plain typed objects so callers never touch the raw Result.
 * - ContractTransactionReceipt is the resolved type after tx.wait().
 *   tx.wait() returns Promise<null | ContractTransactionReceipt>; we assert
 *   non-null because a mined transaction always produces a receipt.
 * - contract.getFunction("name") is used instead of contract["name"] because
 *   the TypeScript index signature for Contract returns `ContractMethod | undefined`
 *   under strictNullChecks, making direct bracket access non-callable.
 *   getFunction() always returns a ContractMethod and is the idiomatic v6 API.
 */

import {
  ethers,
  type Signer,
  type Provider,
  type ContractTransactionReceipt,
} from "ethers";
import { CONTRACT_CONFIG } from "@/contracts/config";
import type {
  IMaterial,
  IProcess,
  ICertificate,
  IActor,
  ITransfer,
  IFullTraceabilityResult,
  IVerifyCertificateResult,
  ActorRole,
  MaterialStatus,
  CertificateType,
  CertificateStatus,
  TransferStatus,
} from "@/types";

// =============================================================================
// EXPORT 1 — Contract instance factory
// =============================================================================

/**
 * Returns a typed ethers Contract instance bound to the deployed
 * IndustrialTraceability contract.
 *
 * Pass a Signer for read + write access, or a Provider for read-only access.
 * Never call this directly from a React component — use the typed wrappers below.
 */
export function getContract(signerOrProvider: Signer | Provider): ethers.Contract {
  return new ethers.Contract(
    CONTRACT_CONFIG.address,
    CONTRACT_CONFIG.abi,
    signerOrProvider
  );
}

// =============================================================================
// Internal helpers — map raw ethers Result to typed domain objects
// =============================================================================

/**
 * ethers v6 returns struct fields as both named properties and positional
 * entries on a Result array. We pull by name so we are decoupled from ABI
 * field order and surface any mismatch at runtime rather than silently
 * returning wrong values.
 *
 * The parameter type uses `unknown` index signature because ethers Result
 * objects do not have a TypeScript-typed shape — we validate shape at runtime
 * implicitly through field access.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapMaterial(raw: any): IMaterial {
  return {
    id: BigInt(raw.id),
    creator: String(raw.creator),
    mineralType: String(raw.mineralType),
    origin: String(raw.origin),
    quantity: BigInt(raw.quantity),
    unit: String(raw.unit),
    dateCreated: BigInt(raw.dateCreated),
    status: Number(raw.status) as MaterialStatus,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    parentIds: (raw.parentIds as any[]).map((v) => BigInt(v)),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    certificateIds: (raw.certificateIds as any[]).map((v) => BigInt(v)),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    processIds: (raw.processIds as any[]).map((v) => BigInt(v)),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapProcess(raw: any): IProcess {
  return {
    id: BigInt(raw.id),
    materialId: BigInt(raw.materialId),
    processType: String(raw.processType),
    plant: String(raw.plant),
    plantLocation: String(raw.plantLocation),
    timestamp: BigInt(raw.timestamp),
    inputQuantity: BigInt(raw.inputQuantity),
    outputQuantity: BigInt(raw.outputQuantity),
    metadata: String(raw.metadata),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCertificate(raw: any): ICertificate {
  return {
    id: BigInt(raw.id),
    materialId: BigInt(raw.materialId),
    certificateType: Number(raw.certificateType) as CertificateType,
    issuer: String(raw.issuer),
    issuerAddress: String(raw.issuerAddress),
    documentHash: String(raw.documentHash),
    issuedDate: BigInt(raw.issuedDate),
    expiryDate: BigInt(raw.expiryDate),
    status: Number(raw.status) as CertificateStatus,
    ipfsCID: String(raw.ipfsCID),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapActor(raw: any): IActor {
  const isActive = Boolean(raw.isActive);
  return {
    actorAddress: String(raw.actorAddress),
    name: String(raw.name),
    role: Number(raw.role) as ActorRole,
    location: String(raw.location),
    isActive,
    isCertifiedIssuer: Boolean(raw.isCertifiedIssuer),
    // Derive UI status from on-chain isActive flag.
    // ActorStatus.Approved = 1, ActorStatus.Pending = 0 (DECISION 7: numeric literals)
    status: isActive ? 1 : 0,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTransfer(raw: any): ITransfer {
  return {
    id: BigInt(raw.id),
    from: String(raw.from),
    to: String(raw.to),
    materialId: BigInt(raw.materialId),
    quantity: BigInt(raw.quantity),
    dateCreated: BigInt(raw.dateCreated),
    status: Number(raw.status) as TransferStatus,
  };
}

// =============================================================================
// EXPORT 2 — Typed read functions (Provider, read-only)
// =============================================================================

/**
 * Fetches a single material by its on-chain ID.
 * Calls: getMaterial(uint256) → Material tuple
 */
export async function getMaterial(
  provider: Provider,
  materialId: bigint
): Promise<IMaterial> {
  const contract = getContract(provider);
  const raw = await contract.getFunction("getMaterial")(materialId);
  return mapMaterial(raw);
}

/**
 * Fetches all recorded processes for a material.
 * Calls: getMaterialProcesses(uint256) → Process[]
 */
export async function getMaterialProcesses(
  provider: Provider,
  materialId: bigint
): Promise<IProcess[]> {
  const contract = getContract(provider);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = await contract.getFunction("getMaterialProcesses")(materialId) as any[];
  return raw.map(mapProcess);
}

/**
 * Fetches all certificates attached to a material.
 * Calls: getMaterialCertificates(uint256) → Certificate[]
 */
export async function getMaterialCertificates(
  provider: Provider,
  materialId: bigint
): Promise<ICertificate[]> {
  const contract = getContract(provider);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = await contract.getFunction("getMaterialCertificates")(materialId) as any[];
  return raw.map(mapCertificate);
}

/**
 * Fetches the registered actor record for a wallet address.
 * Calls: getActor(address) → Actor tuple
 */
export async function getActor(
  provider: Provider,
  address: string
): Promise<IActor> {
  const contract = getContract(provider);
  const raw = await contract.getFunction("getActor")(address);
  return mapActor(raw);
}

/**
 * Fetches a single certificate by its on-chain ID.
 * Calls: getCertificate(uint256) → Certificate tuple
 */
export async function getCertificate(
  provider: Provider,
  certificateId: bigint
): Promise<ICertificate> {
  const contract = getContract(provider);
  const raw = await contract.getFunction("getCertificate")(certificateId);
  return mapCertificate(raw);
}

/**
 * Fetches a transfer record by its on-chain ID.
 * Calls: getTransfer(uint256) → Transfer tuple
 */
export async function getTransfer(
  provider: Provider,
  transferId: bigint
): Promise<ITransfer> {
  const contract = getContract(provider);
  const raw = await contract.getFunction("getTransfer")(transferId);
  return mapTransfer(raw);
}

/**
 * Verifies whether a certificate is currently valid on-chain.
 * Calls: verifyCertificate(uint256) → (bool isValid, uint8 status)
 */
export async function verifyCertificate(
  provider: Provider,
  certificateId: bigint
): Promise<IVerifyCertificateResult> {
  const contract = getContract(provider);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = await contract.getFunction("verifyCertificate")(certificateId) as any;
  return {
    isValid: Boolean(raw.isValid),
    status: Number(raw.status) as CertificateStatus,
  };
}

/**
 * Retrieves the full traceability graph for a material:
 * ancestor IDs, all process records, and all certificates.
 * Calls: getFullTraceability(uint256) → (uint256[], Process[], Certificate[])
 */
export async function getFullTraceability(
  provider: Provider,
  materialId: bigint
): Promise<IFullTraceabilityResult> {
  const contract = getContract(provider);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = await contract.getFunction("getFullTraceability")(materialId) as any;
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ancestors: (raw.ancestors as any[]).map((v) => BigInt(v)),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    processHistory: (raw.processHistory as any[]).map(mapProcess),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    certs: (raw.certs as any[]).map(mapCertificate),
  };
}

/**
 * Checks whether every ancestor material in the chain was created by a
 * registered, active actor, giving a basic supply chain integrity signal.
 * Calls: verifyOriginChain(uint256) → bool
 */
export async function verifyOriginChain(
  provider: Provider,
  materialId: bigint
): Promise<boolean> {
  const contract = getContract(provider);
  const result = await contract.getFunction("verifyOriginChain")(materialId) as boolean;
  return Boolean(result);
}

// =============================================================================
// EXPORT 3 — Typed write functions (Signer, read + write)
// =============================================================================

/**
 * Internal helper: send a transaction and wait for its receipt.
 * tx.wait() can return null if the node drops the transaction, but in practice
 * this does not occur on Anvil or MetaMask-submitted transactions. We assert
 * non-null so callers receive a concrete receipt without optional chaining.
 */
async function sendAndWait(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  txPromise: Promise<any>
): Promise<ContractTransactionReceipt> {
  const tx = await txPromise;
  const receipt = (await tx.wait()) as ContractTransactionReceipt | null;
  if (receipt === null) {
    throw new Error(
      "Transaction was submitted but no receipt was returned. The node may have dropped it."
    );
  }
  return receipt;
}

/**
 * Registers the signer's address as a supply-chain actor.
 * Calls: registerActor(string name, uint8 role, string location)
 */
export async function registerActor(
  signer: Signer,
  name: string,
  role: ActorRole,
  location: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("registerActor")(name, role, location));
}

/**
 * Grants a registered actor permission to issue on-chain certificates.
 * Admin-only — will revert if signer is not the contract admin.
 * Calls: certifyIssuer(address issuerAddress)
 */
export async function certifyIssuer(
  signer: Signer,
  issuerAddress: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("certifyIssuer")(issuerAddress));
}

/**
 * Deactivates a registered actor, preventing them from taking future actions.
 * Admin-only.
 * Calls: deactivateActor(address actorAddress)
 */
export async function deactivateActor(
  signer: Signer,
  actorAddress: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("deactivateActor")(actorAddress));
}

/**
 * Approves a pending actor registration, setting their account to active.
 * Admin-only — will revert if signer is not the contract admin.
 * Calls: approveActor(address actorAddress)
 */
export async function approveActor(
  signer: Signer,
  actorAddress: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("approveActor")(actorAddress));
}

/**
 * Rejects a pending actor registration, preventing them from acting on-chain.
 * Admin-only — will revert if signer is not the contract admin.
 * Calls: rejectActor(address actorAddress)
 */
export async function rejectActor(
  signer: Signer,
  actorAddress: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("rejectActor")(actorAddress));
}

/**
 * Creates a new raw mineral batch on-chain.
 * Caller must be a registered, active actor.
 * Calls: createMaterial(string mineralType, string origin, uint256 quantity, string unit)
 * Returns: the transaction receipt (materialId is in the emitted MaterialCreated event)
 */
export async function createMaterial(
  signer: Signer,
  mineralType: string,
  origin: string,
  quantity: bigint,
  unit: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("createMaterial")(mineralType, origin, quantity, unit)
  );
}

/**
 * Creates a derived material from one or more parent material IDs.
 * Used by Smelters, Manufacturers, OEMs to record transformation.
 * Calls: createDerivedMaterial(string mineralType, uint256[] parentIds, uint256 quantity, string unit)
 * Returns: the transaction receipt (newMaterialId is in the emitted DerivedMaterialCreated event)
 */
export async function createDerivedMaterial(
  signer: Signer,
  mineralType: string,
  parentIds: bigint[],
  quantity: bigint,
  unit: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("createDerivedMaterial")(mineralType, parentIds, quantity, unit)
  );
}

/**
 * Updates the lifecycle status of a material the signer owns.
 * Calls: updateMaterialStatus(uint256 materialId, uint8 newStatus)
 */
export async function updateMaterialStatus(
  signer: Signer,
  materialId: bigint,
  newStatus: MaterialStatus
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("updateMaterialStatus")(materialId, newStatus)
  );
}

/**
 * Records an industrial process step applied to a material.
 * Calls: recordProcess(uint256 materialId, string processType, string plantLocation,
 *                      uint256 inputQty, uint256 outputQty, string metadata)
 * Returns: the transaction receipt (processId is in the emitted ProcessRecorded event)
 */
export async function recordProcess(
  signer: Signer,
  materialId: bigint,
  processType: string,
  plantLocation: string,
  inputQty: bigint,
  outputQty: bigint,
  metadata: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("recordProcess")(
      materialId,
      processType,
      plantLocation,
      inputQty,
      outputQty,
      metadata
    )
  );
}

/**
 * Initiates a transfer of a material to another actor.
 * The recipient must accept before ownership changes on-chain.
 * Calls: requestTransfer(uint256 materialId, address to, uint256 quantity)
 * Returns: the transaction receipt (transferId is in the emitted TransferRequested event)
 */
export async function requestTransfer(
  signer: Signer,
  materialId: bigint,
  to: string,
  quantity: bigint
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("requestTransfer")(materialId, to, quantity)
  );
}

/**
 * Accepts a pending incoming transfer, completing the custody change on-chain.
 * Caller must be the designated transfer recipient.
 * Calls: acceptTransfer(uint256 transferId)
 */
export async function acceptTransfer(
  signer: Signer,
  transferId: bigint
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("acceptTransfer")(transferId));
}

/**
 * Rejects a pending incoming transfer, leaving material ownership unchanged.
 * Caller must be the designated transfer recipient.
 * Calls: rejectTransfer(uint256 transferId)
 */
export async function rejectTransfer(
  signer: Signer,
  transferId: bigint
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(contract.getFunction("rejectTransfer")(transferId));
}

/**
 * Issues a compliance certificate for a material.
 * Caller must be a registered, active actor with isCertifiedIssuer = true.
 * Calls: issueCertificate(uint256 materialId, uint8 certType, string issuer,
 *                         string docHash, string ipfsCID, uint256 expiryDate)
 * Returns: the transaction receipt (certificateId is in the emitted CertificateIssued event)
 */
export async function issueCertificate(
  signer: Signer,
  materialId: bigint,
  certType: CertificateType,
  issuer: string,
  documentHash: string,
  ipfsCID: string,
  expiryDate: bigint
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("issueCertificate")(
      materialId,
      certType,
      issuer,
      documentHash,
      ipfsCID,
      expiryDate
    )
  );
}

/**
 * Revokes a previously issued certificate with a stated reason.
 * Caller must be the original certificate issuer or the contract admin.
 * Calls: revokeCertificate(uint256 certificateId, string reason)
 */
export async function revokeCertificate(
  signer: Signer,
  certificateId: bigint,
  reason: string
): Promise<ContractTransactionReceipt> {
  const contract = getContract(signer);
  return sendAndWait(
    contract.getFunction("revokeCertificate")(certificateId, reason)
  );
}
