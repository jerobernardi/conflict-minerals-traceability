/**
 * web/src/app/api/dashboard/stats/route.test.ts
 *
 * Tests for the GET /api/dashboard/stats route handler.
 *
 * MongoDB models and connectToDatabase are mocked at the module boundary.
 * No real database connection is established.
 *
 * Model query chain: .find({}).sort(...).limit(...).lean() → []
 * countDocuments always resolves to 0 by default; individual tests override as needed.
 */

import { NextRequest } from "next/server";
import { vi, describe, it, expect, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Module-level mocks — must be declared before any import of the module under test
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  MaterialModel: {
    countDocuments: vi.fn().mockResolvedValue(0),
    find: vi.fn(),
  },
  CertificateModel: {
    countDocuments: vi.fn().mockResolvedValue(0),
    find: vi.fn(),
  },
  TransferModel: {
    countDocuments: vi.fn().mockResolvedValue(0),
    find: vi.fn(),
  },
}));

// Import after mocks are in place
import { GET } from "./route";
import { connectToDatabase } from "@/lib/mongodb";
import { MaterialModel, CertificateModel, TransferModel } from "@/models";

// ---------------------------------------------------------------------------
// Typed references so TypeScript does not complain about .mock
// ---------------------------------------------------------------------------

const mockConnectToDatabase = vi.mocked(connectToDatabase);
const mockMaterialCount = vi.mocked(MaterialModel.countDocuments);
const mockCertificateCount = vi.mocked(CertificateModel.countDocuments);
const mockTransferCount = vi.mocked(TransferModel.countDocuments);
const mockMaterialFind = vi.mocked(MaterialModel.find);
const mockCertificateFind = vi.mocked(CertificateModel.find);
const mockTransferFind = vi.mocked(TransferModel.find);

// ---------------------------------------------------------------------------
// Helper: build the chained find mock → .sort().limit().lean() → []
// ---------------------------------------------------------------------------

function setupFindChain(model: {
  find: ReturnType<typeof vi.fn>;
}) {
  const mockLean = vi.fn().mockResolvedValue([]);
  const mockLimit = vi.fn().mockReturnValue({ lean: mockLean });
  const mockSort = vi.fn().mockReturnValue({ limit: mockLimit });
  model.find.mockReturnValue({ sort: mockSort });
  return { mockSort, mockLimit, mockLean };
}

// ---------------------------------------------------------------------------
// Helper: construct a NextRequest for the stats endpoint
// ---------------------------------------------------------------------------

function makeRequest(params: Record<string, string>): NextRequest {
  const qs = new URLSearchParams(params).toString();
  return new NextRequest(`http://localhost/api/dashboard/stats?${qs}`);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GET /api/dashboard/stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset all countDocuments to resolve 0
    mockMaterialCount.mockResolvedValue(0);
    mockCertificateCount.mockResolvedValue(0);
    mockTransferCount.mockResolvedValue(0);
    mockConnectToDatabase.mockResolvedValue({} as Awaited<ReturnType<typeof connectToDatabase>>);
    // Set up default find chains for all models
    setupFindChain({ find: mockMaterialFind });
    setupFindChain({ find: mockCertificateFind });
    setupFindChain({ find: mockTransferFind });
  });

  // -------------------------------------------------------------------------
  // Missing parameters
  // -------------------------------------------------------------------------

  it("returns error when address param is missing", async () => {
    const req = makeRequest({ role: "1" });
    const res = await GET(req);
    const json = await res.json();

    expect(json.data).toBeNull();
    expect(json.error).toBe(
      "Missing required parameters: address and role"
    );
  });

  it("returns error when role param is missing", async () => {
    const req = makeRequest({ address: "0xabc" });
    const res = await GET(req);
    const json = await res.json();

    expect(json.data).toBeNull();
    expect(json.error).toBe(
      "Missing required parameters: address and role"
    );
  });

  it("returns error when both address and role params are missing", async () => {
    const req = makeRequest({});
    const res = await GET(req);
    const json = await res.json();

    expect(json.data).toBeNull();
    expect(json.error).toBe(
      "Missing required parameters: address and role"
    );
  });

  // -------------------------------------------------------------------------
  // Invalid role parameter
  // -------------------------------------------------------------------------

  it("returns error when role is a non-numeric string", async () => {
    const req = makeRequest({ address: "0xabc", role: "abc" });
    const res = await GET(req);
    const json = await res.json();

    expect(json.data).toBeNull();
    expect(json.error).toBe("Invalid role parameter");
  });

  // -------------------------------------------------------------------------
  // Valid Extractor request (role=1)
  // -------------------------------------------------------------------------

  it("returns data shape with stats and recentActivity for a valid Extractor request (role=1)", async () => {
    const req = makeRequest({ address: "0xabc123", role: "1" });
    const res = await GET(req);
    const json = await res.json();

    expect(json.error).toBeNull();
    expect(json.data).not.toBeNull();
    expect(json.data).toHaveProperty("stats");
    expect(json.data).toHaveProperty("recentActivity");
    expect(Array.isArray(json.data.recentActivity)).toBe(true);
  });

  it("calls MaterialModel.countDocuments with an address RegExp filter for Extractor (role=1)", async () => {
    const req = makeRequest({ address: "0xabc123", role: "1" });
    await GET(req);

    // materialsCreated uses { creator: addrRegex }
    const calls = mockMaterialCount.mock.calls;
    const creatorCall = calls.find(
      (args) =>
        typeof args[0] === "object" &&
        args[0] !== null &&
        "creator" in (args[0] as unknown as Record<string, unknown>)
    );
    expect(creatorCall).toBeDefined();
    const filter = (creatorCall as unknown as [Record<string, unknown>])[0];
    expect(filter.creator).toBeInstanceOf(RegExp);
  });

  // -------------------------------------------------------------------------
  // Admin request (role=8)
  // -------------------------------------------------------------------------

  it("calls MaterialModel.countDocuments with empty filter {} for Admin (role=8)", async () => {
    const req = makeRequest({ address: "0xadmin", role: "8" });
    await GET(req);

    // Admin uses MaterialModel.countDocuments({}) for materialsCreated
    const calls = mockMaterialCount.mock.calls;
    // At least one call should be with exactly {}
    const globalCall = calls.find(
      (args) =>
        typeof args[0] === "object" &&
        args[0] !== null &&
        Object.keys(args[0] as object).length === 0
    );
    expect(globalCall).toBeDefined();
  });

  // -------------------------------------------------------------------------
  // Auditor request (role=7)
  // -------------------------------------------------------------------------

  it("calls MaterialModel.countDocuments with empty filter {} for materialsCreated for Auditor (role=7)", async () => {
    const req = makeRequest({ address: "0xauditor", role: "7" });
    await GET(req);

    const calls = mockMaterialCount.mock.calls;
    // Auditor: materialsCreated = countDocuments({})
    const globalCall = calls.find(
      (args) =>
        typeof args[0] === "object" &&
        args[0] !== null &&
        Object.keys(args[0] as object).length === 0
    );
    expect(globalCall).toBeDefined();
  });

  // -------------------------------------------------------------------------
  // Certifier request (role=6)
  // -------------------------------------------------------------------------

  it("calls CertificateModel.countDocuments for Certifier (role=6)", async () => {
    const req = makeRequest({ address: "0xcertifier", role: "6" });
    await GET(req);

    expect(mockCertificateCount).toHaveBeenCalled();
  });

  it("calls CertificateModel.countDocuments with issuerAddress RegExp filter for Certifier (role=6)", async () => {
    const req = makeRequest({ address: "0xcertifier", role: "6" });
    await GET(req);

    const calls = mockCertificateCount.mock.calls;
    const issuerCall = calls.find(
      (args) =>
        typeof args[0] === "object" &&
        args[0] !== null &&
        "issuerAddress" in (args[0] as unknown as Record<string, unknown>)
    );
    expect(issuerCall).toBeDefined();
    const filter = (issuerCall as unknown as [Record<string, unknown>])[0];
    expect(filter.issuerAddress).toBeInstanceOf(RegExp);
  });

  // -------------------------------------------------------------------------
  // connectToDatabase throws
  // -------------------------------------------------------------------------

  it("returns { data: null, error: <message> } when connectToDatabase throws", async () => {
    mockConnectToDatabase.mockRejectedValueOnce(
      new Error("Connection refused")
    );

    const req = makeRequest({ address: "0xabc", role: "1" });
    const res = await GET(req);
    const json = await res.json();

    expect(json.data).toBeNull();
    expect(json.error).toBe("Connection refused");
  });

  it("returns a generic error message when connectToDatabase throws a non-Error object", async () => {
    mockConnectToDatabase.mockRejectedValueOnce("string error");

    const req = makeRequest({ address: "0xabc", role: "1" });
    const res = await GET(req);
    const json = await res.json();

    expect(json.data).toBeNull();
    expect(typeof json.error).toBe("string");
    expect(json.error.length).toBeGreaterThan(0);
  });
});
