/**
 * web/src/__tests__/api/sync.test.ts
 *
 * Unit tests for GET /api/sync — the blockchain event indexer.
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces every Mongoose model with a controlled spy
 *    so no real MongoDB queries are executed.
 *  - vi.mock("ethers") replaces JsonRpcProvider and Contract with fakes so
 *    no real RPC connection is ever opened.
 *  - vi.mock("@/contracts/config") injects a stable test address and RPC URL.
 *  - Each test calls GET() directly (Next.js route handler pattern) and inspects
 *    the returned NextResponse JSON body.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable refs that both the mock factories and the tests share.
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  // SyncStateModel
  syncFindOne: vi.fn(),
  syncCreate: vi.fn(),
  syncFindOneAndUpdate: vi.fn(),

  // MaterialModel
  materialFindOneAndUpdate: vi.fn(),

  // ProcessModel
  processFindOneAndUpdate: vi.fn(),

  // CertificateModel
  certificateFindOneAndUpdate: vi.fn(),

  // ActorModel
  actorFindOneAndUpdate: vi.fn(),

  // TransferModel
  transferFindOneAndUpdate: vi.fn(),

  // ethers fakes
  getBlockNumber: vi.fn(),
  queryFilter: vi.fn(),
  getFunction: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  SyncStateModel: {
    findOne: (...a: unknown[]) => refs.syncFindOne(...a),
    create: (...a: unknown[]) => refs.syncCreate(...a),
    findOneAndUpdate: (...a: unknown[]) => refs.syncFindOneAndUpdate(...a),
  },
  MaterialModel: {
    findOneAndUpdate: (...a: unknown[]) => refs.materialFindOneAndUpdate(...a),
  },
  ProcessModel: {
    findOneAndUpdate: (...a: unknown[]) => refs.processFindOneAndUpdate(...a),
  },
  CertificateModel: {
    findOneAndUpdate: (...a: unknown[]) => refs.certificateFindOneAndUpdate(...a),
  },
  ActorModel: {
    findOneAndUpdate: (...a: unknown[]) => refs.actorFindOneAndUpdate(...a),
  },
  TransferModel: {
    findOneAndUpdate: (...a: unknown[]) => refs.transferFindOneAndUpdate(...a),
  },
}));

vi.mock("ethers", () => {
  // JsonRpcProvider must be a regular function so `new` works.
  // eslint-disable-next-line prefer-arrow-callback
  const JsonRpcProvider = vi.fn(function MockProvider(this: Record<string, unknown>) {
    this.getBlockNumber = refs.getBlockNumber;
  });

  // eslint-disable-next-line prefer-arrow-callback
  const Contract = vi.fn(function MockContract(this: Record<string, unknown>) {
    this.queryFilter = refs.queryFilter;
    this.getFunction = refs.getFunction;
  });

  return { ethers: { JsonRpcProvider, Contract } };
});

vi.mock("@/contracts/config", () => ({
  CONTRACT_CONFIG: {
    address: "0xTestContract",
    rpcUrl: "http://localhost:8545",
    abi: [],
    chainId: 31337,
    adminAddress: "0xAdmin",
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks — this ensures the mocked modules are in scope.
// ---------------------------------------------------------------------------

import { GET } from "@/app/api/sync/route";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a fake syncState document with the given lastIndexedBlock. */
function makeSyncState(lastIndexedBlock: number) {
  return {
    contractAddress: "0xTestContract",
    lastIndexedBlock,
    lastSyncedAt: new Date(),
    totalEventsIndexed: 0,
  };
}

/**
 * Build a fake EventLog that looks like what ethers returns for contract.queryFilter().
 * The `args` property is set directly — the route code checks `if (!("args" in log))`.
 */
function makeLog(args: Record<string, unknown>, blockNumber = 10) {
  return { args, blockNumber, transactionHash: "0xdeadbeef" };
}

/** Default "empty" queryFilter — returns [] for every event type. */
function setupEmptyQueryFilter() {
  refs.queryFilter.mockResolvedValue([]);
}

// ---------------------------------------------------------------------------
// Default beforeEach: SyncState exists at block 0, chain is at block 100,
// all queryFilter calls return no events.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();

  refs.syncFindOne.mockResolvedValue(makeSyncState(0));
  refs.syncCreate.mockResolvedValue(makeSyncState(0));
  refs.syncFindOneAndUpdate.mockResolvedValue(null);
  refs.materialFindOneAndUpdate.mockResolvedValue(null);
  refs.processFindOneAndUpdate.mockResolvedValue(null);
  refs.certificateFindOneAndUpdate.mockResolvedValue(null);
  refs.actorFindOneAndUpdate.mockResolvedValue(null);
  refs.transferFindOneAndUpdate.mockResolvedValue(null);
  refs.getBlockNumber.mockResolvedValue(100);
  setupEmptyQueryFilter();
  refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(null));
});

// =============================================================================
// GET /api/sync
// =============================================================================

describe("GET /api/sync", () => {
  // -------------------------------------------------------------------------
  // Happy path — success with synced count
  // -------------------------------------------------------------------------

  it("should return 200 with synced count on success", async () => {
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toBeDefined();
    expect(typeof body.data.synced).toBe("number");
    expect(typeof body.data.lastBlock).toBe("number");
  });

  it("should return synced: 0 and lastBlock equal to currentBlock when no events", async () => {
    refs.getBlockNumber.mockResolvedValue(50);

    const response = await GET();
    const body = await response.json();

    expect(body.data.synced).toBe(0);
    expect(body.data.lastBlock).toBe(50);
  });

  // -------------------------------------------------------------------------
  // Early return — already up to date
  // -------------------------------------------------------------------------

  it("should return early with synced: 0 when fromBlock > currentBlock", async () => {
    // lastIndexedBlock = 200, currentBlock = 100 → fromBlock = 201 > 100
    refs.syncFindOne.mockResolvedValue(makeSyncState(200));
    refs.getBlockNumber.mockResolvedValue(100);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.synced).toBe(0);
    expect(body.data.lastBlock).toBe(100);
    // queryFilter must NOT have been called
    expect(refs.queryFilter).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // SyncState creation when none exists
  // -------------------------------------------------------------------------

  it("should create SyncState when none exists and proceed with sync", async () => {
    refs.syncFindOne.mockResolvedValue(null);
    refs.syncCreate.mockResolvedValue(makeSyncState(0));

    const response = await GET();
    const body = await response.json();

    expect(refs.syncCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        contractAddress: "0xTestContract",
        lastIndexedBlock: 0,
        totalEventsIndexed: 0,
      })
    );
    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
  });

  // -------------------------------------------------------------------------
  // SyncState update after sync
  // -------------------------------------------------------------------------

  it("should call SyncStateModel.findOneAndUpdate with currentBlock after sync", async () => {
    refs.getBlockNumber.mockResolvedValue(77);

    await GET();

    expect(refs.syncFindOneAndUpdate).toHaveBeenCalledWith(
      { contractAddress: "0xTestContract" },
      expect.objectContaining({
        $set: expect.objectContaining({ lastIndexedBlock: 77 }),
      })
    );
  });

  // -------------------------------------------------------------------------
  // MaterialCreated event → upsert material
  // -------------------------------------------------------------------------

  it("should handle MaterialCreated event and upsert material with string id", async () => {
    const materialId = BigInt(1);

    // getMaterial() contract call returns raw material data
    const rawMaterial = {
      creator: "0xExtractorAddr",
      mineralType: "Cobalt",
      origin: "DRC Mine",
      quantity: BigInt(500),
      unit: "kg",
      dateCreated: BigInt(1700000000),
      status: 0,
      parentIds: [] as bigint[],
      certificateIds: [] as bigint[],
      processIds: [] as bigint[],
    };

    // queryFilter returns one MaterialCreated log, everything else empty
    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "MaterialCreated") {
        return Promise.resolve([makeLog({ materialId })]);
      }
      return Promise.resolve([]);
    });

    refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(rawMaterial));

    await GET();

    expect(refs.materialFindOneAndUpdate).toHaveBeenCalledWith(
      { id: "1" },
      expect.objectContaining({
        $set: expect.objectContaining({
          id: "1",
          creator: "0xExtractorAddr",
          mineralType: "Cobalt",
          quantity: "500",
        }),
      }),
      { upsert: true, new: true }
    );
  });

  // -------------------------------------------------------------------------
  // ActorRegistered event → upsert actor
  // -------------------------------------------------------------------------

  it("should handle ActorRegistered event and upsert actor document", async () => {
    const actorAddress = "0xActorAddr";

    const rawActor = {
      actorAddress,
      name: "Kolwezi Mine",
      role: 1,
      location: "DRC",
      isActive: true,
      isCertifiedIssuer: false,
    };

    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "ActorRegistered") {
        return Promise.resolve([makeLog({ actorAddress })]);
      }
      return Promise.resolve([]);
    });

    refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(rawActor));

    await GET();

    expect(refs.actorFindOneAndUpdate).toHaveBeenCalledWith(
      { actorAddress },
      expect.objectContaining({
        $set: expect.objectContaining({
          actorAddress,
          name: "Kolwezi Mine",
          role: 1,
          isActive: true,
        }),
      }),
      { upsert: true, new: true }
    );
  });

  // -------------------------------------------------------------------------
  // ActorApproved event → update actor status to 1
  //
  // NOTE: The sync route (web/src/app/api/sync/route.ts) does NOT yet handle
  // the ActorApproved event. It only processes ActorRegistered and
  // ActorDeactivated. These tests define the expected behavior for the next
  // implementation step — they will fail until the route is updated.
  // -------------------------------------------------------------------------

  it("should handle ActorApproved event and update actor status to 1", async () => {
    const actorAddress = "0xActorAddr";

    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "ActorApproved") {
        return Promise.resolve([makeLog({ actorAddress })]);
      }
      return Promise.resolve([]);
    });

    await GET();

    // ActorStatus.Approved = 1
    expect(refs.actorFindOneAndUpdate).toHaveBeenCalledWith(
      { actorAddress },
      expect.objectContaining({
        $set: expect.objectContaining({
          status: 1, // ActorStatus.Approved = 1
        }),
      }),
      expect.anything()
    );
  });

  // -------------------------------------------------------------------------
  // ActorRejected event → update actor status to 2
  //
  // NOTE: The sync route does NOT yet handle the ActorRejected event.
  // This test defines the expected behavior for the next implementation step —
  // it will fail until the route is updated.
  // -------------------------------------------------------------------------

  it("should handle ActorRejected event and update actor status to 2", async () => {
    const actorAddress = "0xActorAddr";

    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "ActorRejected") {
        return Promise.resolve([makeLog({ actorAddress })]);
      }
      return Promise.resolve([]);
    });

    await GET();

    // ActorStatus.Rejected = 2
    expect(refs.actorFindOneAndUpdate).toHaveBeenCalledWith(
      { actorAddress },
      expect.objectContaining({
        $set: expect.objectContaining({
          status: 2, // ActorStatus.Rejected = 2
        }),
      }),
      expect.anything()
    );
  });

  // -------------------------------------------------------------------------
  // CertificateIssued event → upsert certificate
  // -------------------------------------------------------------------------

  it("should handle CertificateIssued event and upsert certificate document", async () => {
    const certificateId = BigInt(5);
    const materialId = BigInt(1);

    const rawCert = {
      certificateType: 5, // RMI
      issuer: "RMI",
      issuerAddress: "0xCertifierAddr",
      documentHash: "abc123",
      issuedDate: BigInt(1700000000),
      expiryDate: BigInt(1800000000),
      status: 0,
      ipfsCID: "ipfs://QmTest",
    };

    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "CertificateIssued") {
        return Promise.resolve([makeLog({ certificateId, materialId })]);
      }
      return Promise.resolve([]);
    });

    refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(rawCert));

    await GET();

    expect(refs.certificateFindOneAndUpdate).toHaveBeenCalledWith(
      { id: "5" },
      expect.objectContaining({
        $set: expect.objectContaining({
          id: "5",
          materialId: "1",
          certificateType: 5,
          ipfsCID: "ipfs://QmTest",
        }),
      }),
      { upsert: true, new: true }
    );
  });

  // -------------------------------------------------------------------------
  // TransferRequested event → upsert transfer
  // -------------------------------------------------------------------------

  it("should handle TransferRequested event and upsert transfer document with status 0", async () => {
    const transferId = BigInt(3);
    const from = "0xSenderAddr";
    const to = "0xReceiverAddr";
    const materialId = BigInt(2);

    const rawTransfer = {
      quantity: BigInt(100),
      dateCreated: BigInt(1700000000),
    };

    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "TransferRequested") {
        return Promise.resolve([makeLog({ transferId, from, to, materialId })]);
      }
      return Promise.resolve([]);
    });

    refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(rawTransfer));

    await GET();

    expect(refs.transferFindOneAndUpdate).toHaveBeenCalledWith(
      { id: "3" },
      expect.objectContaining({
        $set: expect.objectContaining({
          id: "3",
          from,
          to,
          materialId: "2",
          quantity: "100",
          status: 0,
        }),
      }),
      { upsert: true, new: true }
    );
  });

  // -------------------------------------------------------------------------
  // 500 on provider connection failure
  // -------------------------------------------------------------------------

  it("should return 500 when provider.getBlockNumber throws", async () => {
    refs.getBlockNumber.mockRejectedValue(new Error("Connection refused"));

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Connection refused");
  });

  it("should return 500 when connectToDatabase throws", async () => {
    const { connectToDatabase } = await import("@/lib/mongodb");
    vi.mocked(connectToDatabase).mockRejectedValueOnce(
      new Error("MongoDB connection failed")
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("MongoDB connection failed");
  });

  // -------------------------------------------------------------------------
  // BigInt serialization — string storage
  // -------------------------------------------------------------------------

  it("should serialize bigint materialId as decimal string in upserted material document", async () => {
    const materialId = BigInt("999999999999999999");

    const rawMaterial = {
      creator: "0xAddr",
      mineralType: "Gold",
      origin: "Mali",
      quantity: BigInt("123456789012345678"),
      unit: "kg",
      dateCreated: BigInt(1700000000),
      status: 0,
      parentIds: [BigInt(1), BigInt(2)] as bigint[],
      certificateIds: [] as bigint[],
      processIds: [] as bigint[],
    };

    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "MaterialCreated") {
        return Promise.resolve([makeLog({ materialId })]);
      }
      return Promise.resolve([]);
    });

    refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(rawMaterial));

    await GET();

    const callArgs = refs.materialFindOneAndUpdate.mock.calls[0];
    const setDoc = callArgs[1].$set;

    // All bigint fields must be stored as strings, never as native bigint
    expect(typeof setDoc.id).toBe("string");
    expect(typeof setDoc.quantity).toBe("string");
    expect(typeof setDoc.dateCreated).toBe("string");
    expect(setDoc.id).toBe("999999999999999999");
    expect(setDoc.quantity).toBe("123456789012345678");
    expect(Array.isArray(setDoc.parentIds)).toBe(true);
    expect(setDoc.parentIds).toEqual(["1", "2"]);
  });

  // -------------------------------------------------------------------------
  // Multiple events — totalEventsProcessed counts all
  // -------------------------------------------------------------------------

  it("should count each event processed toward the synced total", async () => {
    refs.queryFilter.mockImplementation((eventName: string) => {
      if (eventName === "ActorRegistered") {
        return Promise.resolve([
          makeLog({ actorAddress: "0xAddr1" }),
          makeLog({ actorAddress: "0xAddr2" }),
        ]);
      }
      return Promise.resolve([]);
    });

    const rawActor = {
      actorAddress: "0xAddr1",
      name: "Actor",
      role: 1,
      location: "DRC",
      isActive: true,
      isCertifiedIssuer: false,
    };
    refs.getFunction.mockReturnValue(vi.fn().mockResolvedValue(rawActor));

    const response = await GET();
    const body = await response.json();

    expect(body.data.synced).toBe(2);
  });
});
