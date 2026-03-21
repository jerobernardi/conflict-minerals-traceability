/**
 * web/src/__tests__/api/certificates.test.ts
 *
 * Unit tests for GET /api/certificates — web/src/app/api/certificates/route.ts
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces CertificateModel with controlled spies.
 *  - NextRequest is constructed with the full URL so that
 *    request.nextUrl.searchParams parses correctly.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  certificateFind: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  CertificateModel: {
    find: (...a: unknown[]) => refs.certificateFind(...a),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { GET } from "@/app/api/certificates/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const CERT_VALID_RMI = {
  id: "1",
  materialId: "1",
  certificateType: 5, // RMI
  issuer: "RMI",
  issuerAddress: "0xCertifierAddr",
  documentHash: "abc123",
  issuedDate: "1700000000",
  expiryDate: "1800000000",
  status: 0, // Valid
  ipfsCID: "ipfs://QmRMI",
  blockNumber: 15,
  transactionHash: "0xaaa",
  indexedAt: new Date(),
};

const CERT_REVOKED_ITSCI = {
  id: "2",
  materialId: "1",
  certificateType: 6, // ITSCI
  issuer: "ITSCI",
  issuerAddress: "0xCertifierAddr",
  documentHash: "def456",
  issuedDate: "1700000000",
  expiryDate: "1800000000",
  status: 2, // Revoked
  ipfsCID: "ipfs://QmITSCI",
  blockNumber: 20,
  transactionHash: "0xbbb",
  indexedAt: new Date(),
};

const CERT_VALID_ORIGIN = {
  id: "3",
  materialId: "2",
  certificateType: 0, // Origin
  issuer: "Origin Certifier",
  issuerAddress: "0xCertifierAddr2",
  documentHash: "ghi789",
  issuedDate: "1700001000",
  expiryDate: "1800001000",
  status: 0, // Valid
  ipfsCID: "ipfs://QmOrigin",
  blockNumber: 25,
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
// GET /api/certificates
// =============================================================================

describe("GET /api/certificates", () => {
  it("should return all certificates when no query params provided", async () => {
    const chain = makeFindChain([CERT_VALID_RMI, CERT_REVOKED_ITSCI, CERT_VALID_ORIGIN]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/certificates");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveLength(3);
    expect(refs.certificateFind).toHaveBeenCalledWith({});
  });

  it("should filter by materialId when ?materialId= is provided", async () => {
    const chain = makeFindChain([CERT_VALID_RMI, CERT_REVOKED_ITSCI]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/certificates?materialId=1"
    );
    const response = await GET(request);

    expect(refs.certificateFind).toHaveBeenCalledWith(
      expect.objectContaining({ materialId: "1" })
    );
    const body = await response.json();
    expect(body.data).toHaveLength(2);
  });

  it("should filter by status when ?status= is provided", async () => {
    const chain = makeFindChain([CERT_REVOKED_ITSCI]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/certificates?status=2");
    const response = await GET(request);

    expect(refs.certificateFind).toHaveBeenCalledWith(
      expect.objectContaining({ status: 2 })
    );
    const body = await response.json();
    expect(body.data[0].status).toBe(2);
  });

  it("should filter by certificateType when ?type= is provided", async () => {
    const chain = makeFindChain([CERT_VALID_RMI]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest("http://localhost:3000/api/certificates?type=5");
    const response = await GET(request);

    expect(refs.certificateFind).toHaveBeenCalledWith(
      expect.objectContaining({ certificateType: 5 })
    );
    const body = await response.json();
    expect(body.data[0].certificateType).toBe(5);
  });

  it("should combine materialId, status, and type when all provided", async () => {
    const chain = makeFindChain([CERT_VALID_RMI]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/certificates?materialId=1&status=0&type=5"
    );
    await GET(request);

    expect(refs.certificateFind).toHaveBeenCalledWith({
      materialId: "1",
      status: 0,
      certificateType: 5,
    });
  });

  it("should return empty array when no certificates match", async () => {
    const chain = makeFindChain([]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/certificates?materialId=999"
    );
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toEqual([]);
  });

  it("should ignore ?status= when the value is not a valid integer", async () => {
    const chain = makeFindChain([CERT_VALID_RMI]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/certificates?status=invalid"
    );
    await GET(request);

    const queryArg = refs.certificateFind.mock.calls[0][0] as Record<string, unknown>;
    expect(queryArg).not.toHaveProperty("status");
  });

  it("should ignore ?type= when the value is not a valid integer", async () => {
    const chain = makeFindChain([CERT_VALID_RMI]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/certificates?type=notanumber"
    );
    await GET(request);

    const queryArg = refs.certificateFind.mock.calls[0][0] as Record<string, unknown>;
    expect(queryArg).not.toHaveProperty("certificateType");
  });

  it("should return 500 when CertificateModel.find throws", async () => {
    refs.certificateFind.mockImplementation(() => {
      throw new Error("Atlas cluster unreachable");
    });

    const request = makeRequest("http://localhost:3000/api/certificates");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Atlas cluster unreachable");
  });

  it("should return 500 with fallback message when a non-Error is thrown", async () => {
    refs.certificateFind.mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw undefined;
    });

    const request = makeRequest("http://localhost:3000/api/certificates");
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Failed to fetch certificates");
  });

  it("should store materialId as string (not number) in the query", async () => {
    const chain = makeFindChain([]);
    refs.certificateFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/certificates?materialId=42"
    );
    await GET(request);

    const queryArg = refs.certificateFind.mock.calls[0][0] as Record<string, unknown>;
    // materialId is stored as a string in MongoDB (bigint serialized)
    expect(typeof queryArg.materialId).toBe("string");
    expect(queryArg.materialId).toBe("42");
  });
});
