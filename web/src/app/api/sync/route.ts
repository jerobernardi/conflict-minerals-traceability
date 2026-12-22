/**
 * web/src/app/api/sync/route.ts
 *
 * Blockchain event indexer — Approach A (on-demand polling).
 *
 * GET /api/sync
 *   Queries all IndustrialTraceability events from the last indexed block to
 *   the current chain head, upserts documents into MongoDB, and updates the
 *   SyncState record.
 *
 * Never import this file in client components — it uses mongoose and ethers
 * server-side providers.
 */

import { NextResponse } from "next/server";
import { ethers } from "ethers";
import { connectToDatabase } from "@/lib/mongodb";
import {
  MaterialModel,
  ProcessModel,
  CertificateModel,
  ActorModel,
  TransferModel,
  SyncStateModel,
} from "@/models";
import { CONTRACT_CONFIG } from "@/contracts/config";
import type { ApiResponse } from "@/types";

// ---------------------------------------------------------------------------
// BigInt serialization helper
// ---------------------------------------------------------------------------

/**
 * Converts a bigint returned by ethers v6 to a decimal string for MongoDB
 * storage. MongoDB int64 max (2^63-1) is smaller than uint256 max (2^256-1),
 * so string is the only safe representation.
 */
function serializeBigInt(value: bigint): string {
  return value.toString();
}

// ---------------------------------------------------------------------------
// GET handler
// ---------------------------------------------------------------------------

export async function GET(): Promise<
  NextResponse<ApiResponse<{ synced: number; lastBlock: number }>>
> {
  try {
    // -----------------------------------------------------------------------
    // STEP A — Connect to MongoDB and get/create SyncState
    // -----------------------------------------------------------------------

    await connectToDatabase();

    let syncState = await SyncStateModel.findOne({
      contractAddress: CONTRACT_CONFIG.address,
    });

    if (!syncState) {
      syncState = await SyncStateModel.create({
        contractAddress: CONTRACT_CONFIG.address,
        lastIndexedBlock: 0,
        lastSyncedAt: new Date(),
        totalEventsIndexed: 0,
      });
    }

    // Use lastIndexedBlock (not +1) to re-process the boundary block on every
    // sync. This ensures events that landed in the same block as the last sync
    // are not skipped. Upsert logic (findOneAndUpdate with upsert:true) makes
    // reprocessing idempotent.
    let fromBlock = syncState.lastIndexedBlock > 0
      ? syncState.lastIndexedBlock
      : 0;

    // -----------------------------------------------------------------------
    // STEP B — Create read-only provider and get current block
    // -----------------------------------------------------------------------

    const provider = new ethers.JsonRpcProvider(CONTRACT_CONFIG.rpcUrl);
    const contract = new ethers.Contract(
      CONTRACT_CONFIG.address,
      CONTRACT_CONFIG.abi,
      provider
    );

    const currentBlock = await provider.getBlockNumber();

    // Detect chain reset (Anvil restart + redeploy): if the last indexed block
    // is ahead of the current chain head, the chain was wiped. Clear all
    // indexed data and re-index from genesis so stale documents don't persist.
    if (fromBlock > currentBlock) {
      await Promise.all([
        MaterialModel.deleteMany({}),
        ProcessModel.deleteMany({}),
        CertificateModel.deleteMany({}),
        ActorModel.deleteMany({}),
        TransferModel.deleteMany({}),
        SyncStateModel.deleteMany({ contractAddress: CONTRACT_CONFIG.address }),
      ]);
      syncState = await SyncStateModel.create({
        contractAddress: CONTRACT_CONFIG.address,
        lastIndexedBlock: 0,
        lastSyncedAt: new Date(),
        totalEventsIndexed: 0,
      });
      // Re-index from genesis after the wipe.
      fromBlock = 0;
    }

    // -----------------------------------------------------------------------
    // STEP C — Query all event types in parallel
    // -----------------------------------------------------------------------

    const [
      materialCreatedLogs,
      derivedMaterialCreatedLogs,
      processRecordedLogs,
      materialStatusChangedLogs,
      materialTransferredLogs,
      certificateIssuedLogs,
      certificateRevokedLogs,
      actorRegisteredLogs,
      actorDeactivatedLogs,
      actorApprovedLogs,
      actorRejectedLogs,
      transferRequestedLogs,
      transferAcceptedLogs,
      transferRejectedLogs,
    ] = await Promise.all([
      contract.queryFilter("MaterialCreated", fromBlock, currentBlock),
      contract.queryFilter(
        "DerivedMaterialCreated",
        fromBlock,
        currentBlock
      ),
      contract.queryFilter("ProcessRecorded", fromBlock, currentBlock),
      contract.queryFilter(
        "MaterialStatusChanged",
        fromBlock,
        currentBlock
      ),
      contract.queryFilter("MaterialTransferred", fromBlock, currentBlock),
      contract.queryFilter("CertificateIssued", fromBlock, currentBlock),
      contract.queryFilter("CertificateRevoked", fromBlock, currentBlock),
      contract.queryFilter("ActorRegistered", fromBlock, currentBlock),
      contract.queryFilter("ActorDeactivated", fromBlock, currentBlock),
      contract.queryFilter("ActorApproved", fromBlock, currentBlock),
      contract.queryFilter("ActorRejected", fromBlock, currentBlock),
      contract.queryFilter("TransferRequested", fromBlock, currentBlock),
      contract.queryFilter(
        "TransferAccepted",
        fromBlock,
        currentBlock
      ),
      contract.queryFilter("TransferRejected", fromBlock, currentBlock),
    ]);

    let totalEventsProcessed = 0;

    // -----------------------------------------------------------------------
    // STEP D — Process events by type
    // -----------------------------------------------------------------------

    // --- MaterialCreated ---
    for (const log of materialCreatedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const materialId: bigint = BigInt(args.materialId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = await contract.getFunction("getMaterial")(materialId);

      await MaterialModel.findOneAndUpdate(
        { id: serializeBigInt(materialId) },
        {
          $set: {
            id: serializeBigInt(materialId),
            creator: String(raw.creator),
            mineralType: String(raw.mineralType),
            origin: String(raw.origin),
            quantity: serializeBigInt(BigInt(raw.quantity)),
            unit: String(raw.unit),
            dateCreated: serializeBigInt(BigInt(raw.dateCreated)),
            status: Number(raw.status),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            parentIds: (raw.parentIds as any[]).map((v) =>
              serializeBigInt(BigInt(v))
            ),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            certificateIds: (raw.certificateIds as any[]).map((v) =>
              serializeBigInt(BigInt(v))
            ),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            processIds: (raw.processIds as any[]).map((v) =>
              serializeBigInt(BigInt(v))
            ),
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
            indexedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
      totalEventsProcessed++;
    }

    // --- DerivedMaterialCreated ---
    for (const log of derivedMaterialCreatedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const newMaterialId: bigint = BigInt(args.newMaterialId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = await contract.getFunction("getMaterial")(newMaterialId);

      await MaterialModel.findOneAndUpdate(
        { id: serializeBigInt(newMaterialId) },
        {
          $set: {
            id: serializeBigInt(newMaterialId),
            creator: String(raw.creator),
            mineralType: String(raw.mineralType),
            origin: String(raw.origin),
            quantity: serializeBigInt(BigInt(raw.quantity)),
            unit: String(raw.unit),
            dateCreated: serializeBigInt(BigInt(raw.dateCreated)),
            status: Number(raw.status),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            parentIds: (raw.parentIds as any[]).map((v) =>
              serializeBigInt(BigInt(v))
            ),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            certificateIds: (raw.certificateIds as any[]).map((v) =>
              serializeBigInt(BigInt(v))
            ),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            processIds: (raw.processIds as any[]).map((v) =>
              serializeBigInt(BigInt(v))
            ),
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
            indexedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
      totalEventsProcessed++;
    }

    // --- ProcessRecorded ---
    for (const log of processRecordedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const processId: bigint = BigInt(args.processId);
      const materialId: bigint = BigInt(args.materialId);

      // Fetch all processes for this material and find the matching one
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const allProcesses: any[] = await contract.getFunction(
        "getMaterialProcesses"
      )(materialId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = allProcesses.find(
        (p) => BigInt(p.id) === processId
      );

      if (raw) {
        await ProcessModel.findOneAndUpdate(
          { id: serializeBigInt(processId) },
          {
            $set: {
              id: serializeBigInt(processId),
              materialId: serializeBigInt(materialId),
              processType: String(raw.processType),
              plant: String(raw.plant),
              plantLocation: String(raw.plantLocation),
              timestamp: serializeBigInt(BigInt(raw.timestamp)),
              inputQuantity: serializeBigInt(BigInt(raw.inputQuantity)),
              outputQuantity: serializeBigInt(BigInt(raw.outputQuantity)),
              metadata: String(raw.metadata),
              blockNumber: log.blockNumber,
              transactionHash: log.transactionHash,
              indexedAt: new Date(),
            },
          },
          { upsert: true, new: true }
        );

        // Update the parent material's processIds array
        await MaterialModel.findOneAndUpdate(
          { id: serializeBigInt(materialId) },
          { $addToSet: { processIds: serializeBigInt(processId) } }
        );
      }
      totalEventsProcessed++;
    }

    // --- MaterialStatusChanged ---
    for (const log of materialStatusChangedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const materialId: bigint = BigInt(args.materialId);
      const newStatus: number = Number(args.newStatus);

      await MaterialModel.findOneAndUpdate(
        { id: serializeBigInt(materialId) },
        { $set: { status: newStatus } }
      );
      totalEventsProcessed++;
    }

    // --- MaterialTransferred ---
    for (const log of materialTransferredLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const materialId: bigint = BigInt(args.materialId);
      const to: string = String(args.to);

      await MaterialModel.findOneAndUpdate(
        { id: serializeBigInt(materialId) },
        { $set: { creator: to } }
      );
      totalEventsProcessed++;
    }

    // --- CertificateIssued ---
    for (const log of certificateIssuedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const certificateId: bigint = BigInt(args.certificateId);
      const materialId: bigint = BigInt(args.materialId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = await contract.getFunction("getCertificate")(
        certificateId
      );

      await CertificateModel.findOneAndUpdate(
        { id: serializeBigInt(certificateId) },
        {
          $set: {
            id: serializeBigInt(certificateId),
            materialId: serializeBigInt(materialId),
            certificateType: Number(raw.certificateType),
            issuer: String(raw.issuer),
            issuerAddress: String(raw.issuerAddress),
            documentHash: String(raw.documentHash),
            issuedDate: serializeBigInt(BigInt(raw.issuedDate)),
            expiryDate: serializeBigInt(BigInt(raw.expiryDate)),
            status: Number(raw.status),
            ipfsCID: String(raw.ipfsCID),
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
            indexedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      // Update the parent material's certificateIds array
      await MaterialModel.findOneAndUpdate(
        { id: serializeBigInt(materialId) },
        { $addToSet: { certificateIds: serializeBigInt(certificateId) } }
      );
      totalEventsProcessed++;
    }

    // --- CertificateRevoked ---
    for (const log of certificateRevokedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const certificateId: bigint = BigInt(args.certificateId);

      // CertificateStatus.Revoked = 2
      await CertificateModel.findOneAndUpdate(
        { id: serializeBigInt(certificateId) },
        { $set: { status: 2 } }
      );
      totalEventsProcessed++;
    }

    // --- ActorRegistered ---
    for (const log of actorRegisteredLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const actorAddress: string = String(args.actorAddress);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = await contract.getFunction("getActor")(actorAddress);

      await ActorModel.findOneAndUpdate(
        { actorAddress },
        {
          $set: {
            actorAddress: String(raw.actorAddress),
            name: String(raw.name),
            role: Number(raw.role),
            location: String(raw.location),
            isActive: Boolean(raw.isActive),
            isCertifiedIssuer: Boolean(raw.isCertifiedIssuer),
            // ActorStatus.Pending = 0 — set on registration, updated by approve/reject events
            status: 0,
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
            indexedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
      totalEventsProcessed++;
    }

    // --- ActorDeactivated ---
    for (const log of actorDeactivatedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const actorAddress: string = String(args.actorAddress);

      // ActorStatus.Canceled = 3
      await ActorModel.findOneAndUpdate(
        { actorAddress },
        { $set: { isActive: false, status: 3 } }
      );
      totalEventsProcessed++;
    }

    // --- ActorApproved ---
    for (const log of actorApprovedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const actorAddress: string = String(args.actorAddress);

      // ActorStatus.Approved = 1
      await ActorModel.findOneAndUpdate(
        { actorAddress },
        { $set: { isActive: true, status: 1 } },
        { new: true }
      );
      totalEventsProcessed++;
    }

    // --- ActorRejected ---
    for (const log of actorRejectedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const actorAddress: string = String(args.actorAddress);

      // ActorStatus.Rejected = 2
      await ActorModel.findOneAndUpdate(
        { actorAddress },
        { $set: { isActive: false, status: 2 } },
        { new: true }
      );
      totalEventsProcessed++;
    }

    // --- TransferRequested ---
    for (const log of transferRequestedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const transferId: bigint = BigInt(args.transferId);
      const from: string = String(args.from);
      const to: string = String(args.to);
      const materialId: bigint = BigInt(args.materialId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = await contract.getFunction("getTransfer")(transferId);

      await TransferModel.findOneAndUpdate(
        { id: serializeBigInt(transferId) },
        {
          $set: {
            id: serializeBigInt(transferId),
            from,
            to,
            materialId: serializeBigInt(materialId),
            quantity: serializeBigInt(BigInt(raw.quantity)),
            dateCreated: serializeBigInt(BigInt(raw.dateCreated)),
            // TransferStatus.Pending = 0
            status: 0,
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
            indexedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
      totalEventsProcessed++;
    }

    // --- TransferAccepted ---
    for (const log of transferAcceptedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const transferId: bigint = BigInt(args.transferId);

      // TransferStatus.Accepted = 1
      await TransferModel.findOneAndUpdate(
        { id: serializeBigInt(transferId) },
        { $set: { status: 1 } }
      );
      totalEventsProcessed++;
    }

    // --- TransferRejected ---
    for (const log of transferRejectedLogs) {
      if (!("args" in log)) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const args = log.args as any;
      const transferId: bigint = BigInt(args.transferId);

      // TransferStatus.Rejected = 2
      await TransferModel.findOneAndUpdate(
        { id: serializeBigInt(transferId) },
        { $set: { status: 2 } }
      );
      totalEventsProcessed++;
    }

    // -----------------------------------------------------------------------
    // STEP E — Update SyncState
    // -----------------------------------------------------------------------

    await SyncStateModel.findOneAndUpdate(
      { contractAddress: CONTRACT_CONFIG.address },
      {
        $set: { lastIndexedBlock: currentBlock, lastSyncedAt: new Date() },
        $inc: { totalEventsIndexed: totalEventsProcessed },
      }
    );

    // -----------------------------------------------------------------------
    // STEP F — Return response
    // -----------------------------------------------------------------------

    return NextResponse.json({
      data: {
        synced: totalEventsProcessed,
        lastBlock: currentBlock,
      },
      error: null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown sync error occurred";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
