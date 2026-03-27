/**
 * web/src/__tests__/api/profile.test.ts
 *
 * Unit tests for GET /api/profile?address=0x...
 * Route: web/src/app/api/profile/route.ts
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces all five models with controlled spies.
 *  - NextRequest is constructed with a full URL so that
 *    request.nextUrl.searchParams parses correctly.
 *  - MaterialModel.find is called twice in the happy path (owned materials +
 *    transferred materials). Separate call-count tracking distinguishes them.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted — declare spy refs before any mock factory runs
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  actorFindOne: vi.fn(),
  materialFind: vi.fn(),
  transferFind: vi.fn(),
  certificateCount: vi.fn(),
  processCount: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks — must appear before the SUT import
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  ActorModel: {
    findOne: (...a: unknown[]) => refs.actorFindOne(...a),
  },
  MaterialModel: {
    find: (...a: unknown[]) => refs.materialFind(...a),
  },
  TransferModel: {
    find: (...a: unknown[]) => refs.transferFind(...a),
  },
  CertificateModel: {
    countDocuments: (...a: unknown[]) => refs.certificateCount(...a),
  },
  ProcessModel: {
    countDocuments: (...a: unknown[]) => refs.processCount(...a),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks
// ---------------------------------------------------------------------------

import { GET } from "@/app/api/profile/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const ADDRESS = "0xAbCdEf1234567890abcdef1234567890abcdef12";
const ADDRESS_LOWER = ADDRESS.toLowerCase();

const ACTOR_FIXTURE = {
  actorAddress: ADDRESS_LOWER,
  name: "Kolwezi Mining Co.",
  role: 1,
  location: "DRC",
  isActive: true,
  isCertifiedIssuer: false,
  blockNumber: 10,
  transactionHash: "0xaaa",
  indexedAt: new Date(),
};

const MATERIAL_1 = {
  id: "1",
  creator: ADDRESS_LOWER,
  mineralType: "Cobalt",
  origin: "Kolwezi",
  quantity: "500",
  unit: "kg",
  dateCreated: "1700000000",
  status: 0,
  parentIds: [],
  certificateIds: [],
  processIds: [],
  blockNumber: 10,
  transactionHash: "0xbbb",
  indexedAt: new Date(),
};

const MATERIAL_2 = {
  id: "2",
  creator: ADDRESS_LOWER,
  mineralType: "Coltan",
  origin: "Kolwezi",
  quantity: "200",
  unit: "kg",
  dateCreated: "1700001000",
  status: 0,
  parentIds: [],
  certificateIds: [],
  processIds: [],
  blockNumber: 12,
  transactionHash: "0xccc",
  indexedAt: new Date(),
};

const TRANSFER_ACCEPTED = {
  id: "10",
  from: ADDRESS_LOWER,
  to: "0xRecipient",
  materialId: "3",
  quantity: "100",
  dateCreated: "1700002000",
  status: 1, // TransferStatus.Accepted
  blockNumber: 15,
  transactionHash: "0xddd",
  indexedAt: new Date(),
};

const TRANSFERRED_MATERIAL = {
  id: "3",
  creator: ADDRESS_LOWER,
  mineralType: "Gold",
  origin: "Mine X",
  quantity: "100",
  unit: "kg",
  dateCreated: "1699999000",
  status: 5,
  parentIds: [],
  certificateIds: [],
  processIds: [],
  blockNumber: 8,
  transactionHash: "0xeee",
  indexedAt: new Date(),
};

// ---------------------------------------------------------------------------
// Chain builder helpers
// ---------------------------------------------------------------------------

/**
 * Builds a chainable mock for Model.findOne().lean()
 * Used by ActorModel.findOne — no sort step.
 */
function makeFindOneChain(data: unknown) {
  const leanFn = vi.fn().mockResolvedValue(data);
  return { lean: leanFn };
}

/**
 * Builds a chainable mock for Model.find().sort().lean()
 * Used by MaterialModel.find — route calls .sort() before .lean().
 */
function makeSortFindChain(data: unknown[]) {
  const leanFn = vi.fn().mockResolvedValue(data);
  const sortFn = vi.fn().mockReturnValue({ lean: leanFn });
  return { sort: sortFn };
}

/**
 * Builds a chainable mock for Model.find().lean() — no sort step.
 * Used by TransferModel.find — route calls .lean() directly.
 */
function makeLeanFindChain(data: unknown[]) {
  const leanFn = vi.fn().mockResolvedValue(data);
  return { lean: leanFn };
}

function makeRequest(url: string): NextRequest {
  return new NextRequest(url);
}

// ---------------------------------------------------------------------------
// beforeEach
// ---------------------------------------------------------------------------

beforeEach(() => {
  // resetAllMocks clears both invocation history AND unexecuted mockReturnValueOnce
  // queues, preventing stale queued values from leaking into subsequent tests.
  vi.resetAllMocks();
});

// =============================================================================
// GET /api/profile
// =============================================================================

describe("GET /api/profile", () => {
  // -------------------------------------------------------------------------
  // Happy path — registered actor
  // -------------------------------------------------------------------------

  describe("registered actor", () => {
    it("should return 200 with a full ProfileResponse shape", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      // First call: owned materials. Second call: transferred materials by id.
      refs.materialFind
        .mockReturnValueOnce(makeSortFindChain([MATERIAL_1, MATERIAL_2]))
        .mockReturnValueOnce(makeSortFindChain([TRANSFERRED_MATERIAL]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([TRANSFER_ACCEPTED]));
      refs.certificateCount.mockResolvedValue(3);
      refs.processCount.mockResolvedValue(5);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.error).toBeNull();
      expect(body.data).toBeDefined();
    });

    it("should populate actor from ActorModel mock", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      refs.materialFind
        .mockReturnValueOnce(makeSortFindChain([MATERIAL_1]))
        .mockReturnValueOnce(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(body.data.actor).toMatchObject({
        actorAddress: ADDRESS_LOWER,
        name: "Kolwezi Mining Co.",
        role: 1,
      });
    });

    it("should populate ownedMaterials from MaterialModel mock", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      refs.materialFind
        .mockReturnValueOnce(makeSortFindChain([MATERIAL_1, MATERIAL_2]))
        .mockReturnValueOnce(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(body.data.ownedMaterials).toHaveLength(2);
      expect(body.data.ownedMaterials[0].id).toBe("1");
      expect(body.data.ownedMaterials[1].id).toBe("2");
    });

    it("should populate transferredMaterials from accepted Transfer docs", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      refs.materialFind
        .mockReturnValueOnce(makeSortFindChain([MATERIAL_1]))
        .mockReturnValueOnce(makeSortFindChain([TRANSFERRED_MATERIAL]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([TRANSFER_ACCEPTED]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(body.data.transferredMaterials).toHaveLength(1);
      expect(body.data.transferredMaterials[0].id).toBe("3");
    });

    it("should return totalCertificates and totalProcesses as numbers", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      refs.materialFind.mockReturnValue(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(7);
      refs.processCount.mockResolvedValue(4);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(typeof body.data.totalCertificates).toBe("number");
      expect(typeof body.data.totalProcesses).toBe("number");
      expect(body.data.totalCertificates).toBe(7);
      expect(body.data.totalProcesses).toBe(4);
    });
  });

  // -------------------------------------------------------------------------
  // Happy path — unregistered address
  // -------------------------------------------------------------------------

  describe("unregistered address", () => {
    it("should return 200 with actor null when address not registered", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(null));
      refs.materialFind.mockReturnValue(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data.actor).toBeNull();
    });

    it("should still return empty arrays and zero counts for unregistered address", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(null));
      refs.materialFind.mockReturnValue(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(body.data.ownedMaterials).toEqual([]);
      expect(body.data.transferredMaterials).toEqual([]);
      expect(body.data.totalCertificates).toBe(0);
      expect(body.data.totalProcesses).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // Concurrency — all five queries invoked
  // -------------------------------------------------------------------------

  describe("concurrency", () => {
    it("should invoke all five model queries for each request", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      refs.materialFind.mockReturnValue(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      await GET(request);

      // Each model must have been called at least once
      expect(refs.actorFindOne).toHaveBeenCalledTimes(1);
      expect(refs.materialFind).toHaveBeenCalledTimes(1); // no transfers → second call skipped
      expect(refs.transferFind).toHaveBeenCalledTimes(1);
      expect(refs.certificateCount).toHaveBeenCalledTimes(1);
      expect(refs.processCount).toHaveBeenCalledTimes(1);
    });

    it("should call MaterialModel.find twice when accepted transfers exist", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(ACTOR_FIXTURE));
      refs.materialFind
        .mockReturnValueOnce(makeSortFindChain([MATERIAL_1]))
        .mockReturnValueOnce(makeSortFindChain([TRANSFERRED_MATERIAL]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([TRANSFER_ACCEPTED]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      await GET(request);

      // Called once for owned materials (Promise.all) + once for transferred materials
      expect(refs.materialFind).toHaveBeenCalledTimes(2);
    });
  });

  // -------------------------------------------------------------------------
  // Validation
  // -------------------------------------------------------------------------

  describe("validation", () => {
    it("should return 400 when address param is missing", async () => {
      const request = makeRequest("http://localhost:3000/api/profile");
      const response = await GET(request);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.data).toBeNull();
      expect(body.error).toMatch(/address/i);
    });

    it("should return 400 when address param is an empty string", async () => {
      const request = makeRequest("http://localhost:3000/api/profile?address=");
      const response = await GET(request);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.data).toBeNull();
      expect(body.error).toMatch(/address/i);
    });
  });

  // -------------------------------------------------------------------------
  // Case-insensitivity
  // -------------------------------------------------------------------------

  describe("case-insensitivity", () => {
    it("should pass a case-insensitive regex to all address-based queries", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(null));
      refs.materialFind.mockReturnValue(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      refs.certificateCount.mockResolvedValue(0);
      refs.processCount.mockResolvedValue(0);

      const mixedCaseAddress = "0xAbCdEf1234567890ABCDEF1234567890abcdef12";
      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${mixedCaseAddress}`
      );
      await GET(request);

      // Verify ActorModel.findOne was called with a case-insensitive regex
      const actorQuery = refs.actorFindOne.mock.calls[0][0] as {
        actorAddress: RegExp;
      };
      expect(actorQuery.actorAddress).toBeInstanceOf(RegExp);
      expect(actorQuery.actorAddress.flags).toContain("i");

      // Verify MaterialModel.find was called with a case-insensitive regex for creator
      const materialQuery = refs.materialFind.mock.calls[0][0] as {
        creator: RegExp;
      };
      expect(materialQuery.creator).toBeInstanceOf(RegExp);
      expect(materialQuery.creator.flags).toContain("i");

      // Verify TransferModel.find was called with a case-insensitive regex for from
      const transferQuery = refs.transferFind.mock.calls[0][0] as {
        from: RegExp;
      };
      expect(transferQuery.from).toBeInstanceOf(RegExp);
      expect(transferQuery.from.flags).toContain("i");
    });
  });

  // -------------------------------------------------------------------------
  // Error handling
  // -------------------------------------------------------------------------

  describe("error handling", () => {
    it("should return 500 when a Mongoose query throws", async () => {
      refs.actorFindOne.mockReturnValue(makeFindOneChain(null));
      refs.materialFind.mockReturnValue(makeSortFindChain([]));
      refs.transferFind.mockReturnValue(makeLeanFindChain([]));
      // Certificate count throws
      refs.certificateCount.mockRejectedValue(
        new Error("MongoDB connection timeout")
      );
      refs.processCount.mockResolvedValue(0);

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body.data).toBeNull();
      expect(body.error).toBe("MongoDB connection timeout");
    });

    it("should return 500 with fallback message when a non-Error is thrown", async () => {
      refs.actorFindOne.mockImplementation(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw "unexpected string error";
      });

      const request = makeRequest(
        `http://localhost:3000/api/profile?address=${ADDRESS}`
      );
      const response = await GET(request);
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body.data).toBeNull();
      expect(body.error).toBe("Failed to fetch profile data");
    });
  });
});
