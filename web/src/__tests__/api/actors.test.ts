/**
 * web/src/__tests__/api/actors.test.ts
 *
 * Unit tests for GET /api/actors — web/src/app/api/actors/route.ts
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces ActorModel with controlled spies.
 *  - NextRequest is constructed with the full URL so that
 *    request.nextUrl.searchParams parses correctly.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  actorFind: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  ActorModel: {
    find: (...a: unknown[]) => refs.actorFind(...a),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { GET } from "@/app/api/actors/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const ACTOR_EXTRACTOR = {
  actorAddress: "0xExtractorAddr",
  name: "Kolwezi Mining Co.",
  role: 1, // Extractor
  location: "DRC",
  isActive: true,
  isCertifiedIssuer: false,
  blockNumber: 5,
  transactionHash: "0xaaa",
  indexedAt: new Date(),
};

const ACTOR_CERTIFIER = {
  actorAddress: "0xCertifierAddr",
  name: "RMI",
  role: 6, // Certifier
  location: "Washington DC",
  isActive: true,
  isCertifiedIssuer: true,
  blockNumber: 6,
  transactionHash: "0xbbb",
  indexedAt: new Date(),
};

const ACTOR_INACTIVE = {
  actorAddress: "0xInactiveAddr",
  name: "Old Smelter",
  role: 2, // Smelter
  location: "Belgium",
  isActive: false,
  isCertifiedIssuer: false,
  blockNumber: 3,
  transactionHash: "0xccc",
  indexedAt: new Date(),
};

/** Builds a chainable mock that resolves via .lean(). */
function makeFindChain(data: unknown[]) {
  const leanFn = vi.fn().mockResolvedValue(data);
  const sortFn = vi.fn().mockReturnValue({ lean: leanFn });
  return { sort: sortFn };
}

function makeRequest(url: string): NextRequest {
  return new NextRequest(url);
}

// ---------------------------------------------------------------------------
// beforeEach
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// GET /api/actors
// =============================================================================

describe("GET /api/actors", () => {
  it("should return all actors when no query params provided", async () => {
    const chain = makeFindChain([ACTOR_EXTRACTOR, ACTOR_CERTIFIER, ACTOR_INACTIVE]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/actors");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveLength(3);
    expect(refs.actorFind).toHaveBeenCalledWith({});
  });

  it("should filter by role when ?role= is provided", async () => {
    const chain = makeFindChain([ACTOR_EXTRACTOR]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/actors?role=1");
    const response = await GET(request);

    expect(refs.actorFind).toHaveBeenCalledWith(
      expect.objectContaining({ role: 1 })
    );
    const body = await response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].role).toBe(1);
  });

  it("should filter by isActive=true when ?isActive=true is provided", async () => {
    const chain = makeFindChain([ACTOR_EXTRACTOR, ACTOR_CERTIFIER]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/actors?isActive=true");
    const response = await GET(request);

    expect(refs.actorFind).toHaveBeenCalledWith(
      expect.objectContaining({ isActive: true })
    );
    const body = await response.json();
    expect(body.data).toHaveLength(2);
  });

  it("should filter by isActive=false when ?isActive=false is provided", async () => {
    const chain = makeFindChain([ACTOR_INACTIVE]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/actors?isActive=false");
    await GET(request);

    expect(refs.actorFind).toHaveBeenCalledWith(
      expect.objectContaining({ isActive: false })
    );
  });

  it("should filter by actorAddress when ?address= is provided", async () => {
    const chain = makeFindChain([ACTOR_CERTIFIER]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/actors?address=0xCertifierAddr"
    );
    const response = await GET(request);

    expect(refs.actorFind).toHaveBeenCalledWith(
      expect.objectContaining({ actorAddress: "0xCertifierAddr" })
    );
    const body = await response.json();
    expect(body.data[0].actorAddress).toBe("0xCertifierAddr");
  });

  it("should return empty array when no actors match the filter", async () => {
    const chain = makeFindChain([]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/actors?role=4");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toEqual([]);
  });

  it("should ignore ?role= when the value is not a valid integer", async () => {
    const chain = makeFindChain([ACTOR_EXTRACTOR, ACTOR_CERTIFIER]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/actors?role=notanumber"
    );
    await GET(request);

    const queryArg = refs.actorFind.mock.calls[0][0] as Record<string, unknown>;
    expect(queryArg).not.toHaveProperty("role");
  });

  it("should combine role, isActive, and address filters when all are provided", async () => {
    const chain = makeFindChain([ACTOR_EXTRACTOR]);
    refs.actorFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/actors?role=1&isActive=true&address=0xExtractorAddr"
    );
    await GET(request);

    expect(refs.actorFind).toHaveBeenCalledWith({
      role: 1,
      isActive: true,
      actorAddress: "0xExtractorAddr",
    });
  });

  it("should return 500 when ActorModel.find throws", async () => {
    refs.actorFind.mockImplementation(() => {
      throw new Error("Timeout connecting to MongoDB");
    });

    const request = makeRequest("http://localhost:3000/api/actors");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Timeout connecting to MongoDB");
  });

  it("should return 500 with fallback message when a non-Error is thrown", async () => {
    refs.actorFind.mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw null;
    });

    const request = makeRequest("http://localhost:3000/api/actors");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Failed to fetch actors");
  });
});
