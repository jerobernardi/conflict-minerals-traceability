/**
 * web/src/__tests__/api/materials.test.ts
 *
 * Unit tests for:
 *   GET /api/materials        — web/src/app/api/materials/route.ts
 *   GET /api/materials/[id]   — web/src/app/api/materials/[id]/route.ts
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces MaterialModel with controlled spies.
 *  - NextRequest is constructed manually using the real Next.js server-side
 *    constructor so that request.nextUrl.searchParams works correctly.
 *  - For the [id] route, the params Promise is resolved inline.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable refs shared between mock factories and tests.
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  materialFind: vi.fn(),
  materialFindOne: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  MaterialModel: {
    find: (...a: unknown[]) => refs.materialFind(...a),
    findOne: (...a: unknown[]) => refs.materialFindOne(...a),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { GET as getMaterials } from "@/app/api/materials/route";
import { GET as getMaterialById } from "@/app/api/materials/[id]/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MATERIAL_1 = {
  id: "1",
  creator: "0xExtractorAddr",
  mineralType: "Cobalt",
  origin: "DRC Mine",
  quantity: "500",
  unit: "kg",
  dateCreated: "1700000000",
  status: 0,
  parentIds: [],
  certificateIds: [],
  processIds: [],
  blockNumber: 10,
  transactionHash: "0xabc",
  indexedAt: new Date(),
};

const MATERIAL_2 = {
  id: "2",
  creator: "0xSmelterAddr",
  mineralType: "Cobalt",
  origin: "Umicore Belgium",
  quantity: "450",
  unit: "kg",
  dateCreated: "1700001000",
  status: 2,
  parentIds: ["1"],
  certificateIds: [],
  processIds: ["1"],
  blockNumber: 20,
  transactionHash: "0xdef",
  indexedAt: new Date(),
};

/** Builds a chainable mock that resolves with the given data for .lean(). */
function makeFindChain(data: unknown[]) {
  const leanFn = vi.fn().mockResolvedValue(data);
  const sortFn = vi.fn().mockReturnValue({ lean: leanFn });
  return { sort: sortFn, _lean: leanFn, _sort: sortFn };
}

/** Builds a NextRequest with the given URL. */
function makeRequest(url: string): NextRequest {
  return new NextRequest(url);
}

// ---------------------------------------------------------------------------
// beforeEach: reset all spies.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// GET /api/materials
// =============================================================================

describe("GET /api/materials", () => {
  it("should return all materials when no query params provided", async () => {
    const chain = makeFindChain([MATERIAL_1, MATERIAL_2]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/materials");
    const response = await getMaterials(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveLength(2);
    // The query passed to find() must be an empty object (no filters)
    expect(refs.materialFind).toHaveBeenCalledWith({});
  });

  it("should filter by creator address when ?owner= is provided", async () => {
    const chain = makeFindChain([MATERIAL_1]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/materials?owner=0xExtractorAddr"
    );
    const response = await getMaterials(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(refs.materialFind).toHaveBeenCalledWith(
      expect.objectContaining({ creator: "0xExtractorAddr" })
    );
    expect(body.data).toHaveLength(1);
    expect(body.data[0].creator).toBe("0xExtractorAddr");
  });

  it("should filter by status when ?status= is provided", async () => {
    const chain = makeFindChain([MATERIAL_2]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/materials?status=2");
    const response = await getMaterials(request);

    expect(refs.materialFind).toHaveBeenCalledWith(
      expect.objectContaining({ status: 2 })
    );
    const body = await response.json();
    expect(body.data[0].status).toBe(2);
  });

  it("should filter by mineralType when ?mineralType= is provided", async () => {
    const chain = makeFindChain([MATERIAL_1, MATERIAL_2]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/materials?mineralType=Cobalt"
    );
    await getMaterials(request);

    expect(refs.materialFind).toHaveBeenCalledWith(
      expect.objectContaining({ mineralType: "Cobalt" })
    );
  });

  it("should combine multiple filters when several params are provided", async () => {
    const chain = makeFindChain([MATERIAL_1]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/materials?owner=0xExtractorAddr&status=0&mineralType=Cobalt"
    );
    await getMaterials(request);

    expect(refs.materialFind).toHaveBeenCalledWith({
      creator: "0xExtractorAddr",
      status: 0,
      mineralType: "Cobalt",
    });
  });

  it("should return empty array when no materials match the filter", async () => {
    const chain = makeFindChain([]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/materials?mineralType=Gold"
    );
    const response = await getMaterials(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toEqual([]);
  });

  it("should ignore ?status= when the value is not a valid integer", async () => {
    const chain = makeFindChain([MATERIAL_1, MATERIAL_2]);
    refs.materialFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/materials?status=invalid"
    );
    await getMaterials(request);

    // status key must NOT appear in the query
    const queryArg = refs.materialFind.mock.calls[0][0] as Record<string, unknown>;
    expect(queryArg).not.toHaveProperty("status");
  });

  it("should return 500 when MaterialModel.find throws", async () => {
    refs.materialFind.mockImplementation(() => {
      throw new Error("DB connection lost");
    });

    const request = makeRequest("http://localhost:3000/api/materials");
    const response = await getMaterials(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("DB connection lost");
  });

  it("should return 500 with fallback message when a non-Error is thrown", async () => {
    refs.materialFind.mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw "unexpected string error";
    });

    const request = makeRequest("http://localhost:3000/api/materials");
    const response = await getMaterials(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Failed to fetch materials");
  });
});

// =============================================================================
// GET /api/materials/[id]
// =============================================================================

describe("GET /api/materials/[id]", () => {
  it("should return the material when found by id", async () => {
    refs.materialFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(MATERIAL_1),
    });

    const request = makeRequest("http://localhost:3000/api/materials/1");
    const response = await getMaterialById(request, {
      params: Promise.resolve({ id: "1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data.id).toBe("1");
    expect(body.data.mineralType).toBe("Cobalt");
    expect(refs.materialFindOne).toHaveBeenCalledWith({ id: "1" });
  });

  it("should return 404 when material is not found", async () => {
    refs.materialFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const request = makeRequest("http://localhost:3000/api/materials/999");
    const response = await getMaterialById(request, {
      params: Promise.resolve({ id: "999" }),
    });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.data).toBeNull();
    expect(body.error).toContain("999");
  });

  it("should return 500 when MaterialModel.findOne throws", async () => {
    refs.materialFindOne.mockImplementation(() => {
      throw new Error("Replica set unavailable");
    });

    const request = makeRequest("http://localhost:3000/api/materials/1");
    const response = await getMaterialById(request, {
      params: Promise.resolve({ id: "1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Replica set unavailable");
  });

  it("should pass the exact id string from route params to findOne", async () => {
    const specificId = "42";
    refs.materialFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue({ ...MATERIAL_1, id: specificId }),
    });

    const request = makeRequest(
      `http://localhost:3000/api/materials/${specificId}`
    );
    await getMaterialById(request, {
      params: Promise.resolve({ id: specificId }),
    });

    expect(refs.materialFindOne).toHaveBeenCalledWith({ id: specificId });
  });

  it("should return 404 with error message containing the id when not found", async () => {
    refs.materialFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const request = makeRequest("http://localhost:3000/api/materials/77");
    const response = await getMaterialById(request, {
      params: Promise.resolve({ id: "77" }),
    });
    const body = await response.json();

    expect(body.error).toContain('"77"');
  });
});
