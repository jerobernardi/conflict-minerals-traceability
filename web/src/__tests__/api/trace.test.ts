/**
 * web/src/__tests__/api/trace.test.ts
 *
 * Unit tests for GET /api/trace/[materialId]/route.ts
 *
 * Strategy:
 *  - vi.mock("@/lib/contract") replaces getFullTraceability(), getMaterial(),
 *    and getContract() with controlled fakes — no real RPC connection.
 *  - vi.mock("ethers") replaces JsonRpcProvider with a constructor no-op so
 *    the route's getServerProvider() call is safe.
 *  - vi.mock("@/contracts/config") injects stable test values.
 *  - The GET handler is called directly with a synthetic NextRequest and a
 *    Promise-wrapped params object (Next.js App Router pattern).
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { IFullTraceabilityResult, IMaterial, IProcess, ICertificate } from "@/types";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable refs shared between mock factories and tests.
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  getFullTraceability: vi.fn(),
  getMaterial: vi.fn(),
  getContract: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks — declared before any SUT imports so Vitest hoists them correctly.
// ---------------------------------------------------------------------------

vi.mock("@/lib/contract", () => ({
  getContract: (...a: unknown[]) => refs.getContract(...a),
  getFullTraceability: (...a: unknown[]) => refs.getFullTraceability(...a),
  getMaterial: (...a: unknown[]) => refs.getMaterial(...a),
}));

vi.mock("ethers", () => {
  // JsonRpcProvider must be a regular function so `new` works inside getServerProvider().
  const JsonRpcProvider = vi.fn(function MockProvider(this: Record<string, unknown>) {
    // Intentionally empty — tests do not exercise provider methods directly.
  });
  return { ethers: { JsonRpcProvider } };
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
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { GET } from "@/app/api/trace/[materialId]/route";

// ---------------------------------------------------------------------------
// Domain fixtures
// ---------------------------------------------------------------------------

/** Raw mineral batch — no parent materials. */
const RAW_EXTRACTION: IMaterial = {
  id: BigInt(1),
  creator: "0xExtractorAddr",
  mineralType: "Cobalt",
  origin: "Kolwezi, DRC",
  quantity: BigInt(500),
  unit: "kg",
  dateCreated: BigInt(1700000000),
  status: 0,   // MaterialStatus.Created
  parentIds: [],
  certificateIds: [],
  processIds: [],
};

/** Refined lot derived from RAW_EXTRACTION (id=1). */
const REFINED_LOT: IMaterial = {
  id: BigInt(2),
  creator: "0xSmelterAddr",
  mineralType: "Cobalt",
  origin: "Example Smelter, Belgium",
  quantity: BigInt(480),
  unit: "kg",
  dateCreated: BigInt(1700010000),
  status: 2,   // MaterialStatus.Processing
  parentIds: [BigInt(1)],
  certificateIds: [BigInt(10)],
  processIds: [BigInt(20)],
};

/** Extraction process record attached to RAW_EXTRACTION. */
const EXTRACTION_PROCESS: IProcess = {
  id: BigInt(20),
  materialId: BigInt(1),
  processType: "Extraction",
  plant: "0xPlantAddr",
  plantLocation: "Kolwezi",
  timestamp: BigInt(1700000500),
  inputQuantity: BigInt(600),
  outputQuantity: BigInt(500),
  metadata: '{"shift":"morning"}',
};

/** Conflict-free certificate attached to RAW_EXTRACTION. */
const CONFLICT_FREE_CERT: ICertificate = {
  id: BigInt(10),
  materialId: BigInt(1),
  certificateType: 7,  // CertificateType.ConflictFree
  issuer: "Example Certifier",
  issuerAddress: "0xCertifierAddr",
  documentHash: "abc123deadbeef",
  issuedDate: BigInt(1700000100),
  expiryDate: BigInt(1800000000),
  status: 0,   // CertificateStatus.Valid
  ipfsCID: "ipfs://QmTestCID",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Builds a minimal IFullTraceabilityResult. */
function makeTraceResult(
  ancestors: bigint[] = [],
  processHistory: IProcess[] = [],
  certs: ICertificate[] = []
): IFullTraceabilityResult {
  return { ancestors, processHistory, certs };
}

/** Calls the GET handler with the given materialId path segment. */
async function callGET(materialId: string) {
  const request = new NextRequest(
    `http://localhost:3000/api/trace/${materialId}`
  );
  return GET(request, { params: Promise.resolve({ materialId }) });
}

// ---------------------------------------------------------------------------
// beforeEach — reset all spies to clean state.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
  // getContract() is called as a void side-effect inside the route;
  // returning an empty object is sufficient.
  refs.getContract.mockReturnValue({});
});

// =============================================================================
// Happy path — 200 with valid TraceGraph shape
// =============================================================================

describe("GET /api/trace/[materialId] — 200 valid response", () => {
  it("should return 200 with a valid TraceGraph shape", async () => {
    refs.getFullTraceability.mockResolvedValue(makeTraceResult());
    refs.getMaterial.mockResolvedValue(RAW_EXTRACTION);

    const response = await callGET("1");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data.nodes)).toBe(true);
    expect(Array.isArray(body.data.edges)).toBe(true);
    expect(Array.isArray(body.data.processes)).toBe(true);
    expect(Array.isArray(body.data.certificates)).toBe(true);
  });

  it("should serialise all BigInt fields to decimal strings (JSON-safe)", async () => {
    refs.getFullTraceability.mockResolvedValue(
      makeTraceResult([], [EXTRACTION_PROCESS], [CONFLICT_FREE_CERT])
    );
    refs.getMaterial.mockResolvedValue(RAW_EXTRACTION);

    const response = await callGET("1");
    const body = await response.json();

    const node = body.data.nodes[0];
    expect(typeof node.materialId).toBe("string");
    // quantity is number (not bigint) per TraceNodeSerialized spec
    expect(typeof node.quantity).toBe("number");

    const proc = body.data.processes[0];
    expect(typeof proc.id).toBe("string");
    expect(typeof proc.materialId).toBe("string");
    expect(typeof proc.timestamp).toBe("string");
    expect(typeof proc.inputQuantity).toBe("string");
    expect(typeof proc.outputQuantity).toBe("string");

    const cert = body.data.certificates[0];
    expect(typeof cert.id).toBe("string");
    expect(typeof cert.materialId).toBe("string");
    expect(typeof cert.issuedDate).toBe("string");
    expect(typeof cert.expiryDate).toBe("string");
  });

  it("should pass through processes and certificates from getFullTraceability", async () => {
    refs.getFullTraceability.mockResolvedValue(
      makeTraceResult([], [EXTRACTION_PROCESS], [CONFLICT_FREE_CERT])
    );
    refs.getMaterial.mockResolvedValue(RAW_EXTRACTION);

    const response = await callGET("1");
    const body = await response.json();

    expect(body.data.processes).toHaveLength(1);
    expect(body.data.processes[0].id).toBe("20");
    expect(body.data.processes[0].processType).toBe("Extraction");
    expect(body.data.processes[0].inputQuantity).toBe("600");
    expect(body.data.processes[0].outputQuantity).toBe("500");

    expect(body.data.certificates).toHaveLength(1);
    expect(body.data.certificates[0].id).toBe("10");
    expect(body.data.certificates[0].issuer).toBe("Example Certifier");
    expect(body.data.certificates[0].ipfsCID).toBe("ipfs://QmTestCID");
  });
});

// =============================================================================
// Node and edge counts
// =============================================================================

describe("GET /api/trace/[materialId] — nodes and edges", () => {
  it("should return 1 node and 0 edges for a raw extraction with no ancestors", async () => {
    refs.getFullTraceability.mockResolvedValue(makeTraceResult());
    refs.getMaterial.mockResolvedValue(RAW_EXTRACTION);

    const response = await callGET("1");
    const body = await response.json();

    expect(body.data.nodes).toHaveLength(1);
    expect(body.data.edges).toHaveLength(0);
    expect(body.data.nodes[0].materialId).toBe("1");
  });

  it("nodes.length should equal ancestors.length + 1 (root material included)", async () => {
    // ancestors = [1n], root = 2
    refs.getFullTraceability.mockResolvedValue(makeTraceResult([BigInt(1)]));
    refs.getMaterial.mockImplementation((_provider: unknown, id: bigint) => {
      if (id === BigInt(1)) return Promise.resolve(RAW_EXTRACTION);
      if (id === BigInt(2)) return Promise.resolve(REFINED_LOT);
      return Promise.reject(new Error(`Unexpected id: ${id}`));
    });

    const response = await callGET("2");
    const body = await response.json();

    // 1 ancestor + 1 root = 2 nodes
    expect(body.data.nodes).toHaveLength(2);
  });

  it("should build edges from each material's parentIds array", async () => {
    // REFINED_LOT.parentIds = [1n] — one edge: 1 → 2
    refs.getFullTraceability.mockResolvedValue(makeTraceResult([BigInt(1)]));
    refs.getMaterial.mockImplementation((_provider: unknown, id: bigint) => {
      if (id === BigInt(1)) return Promise.resolve(RAW_EXTRACTION);
      if (id === BigInt(2)) return Promise.resolve(REFINED_LOT);
      return Promise.reject(new Error(`Unexpected id: ${id}`));
    });

    const response = await callGET("2");
    const body = await response.json();

    expect(body.data.edges).toHaveLength(1);
    expect(body.data.edges[0].parentId).toBe("1");
    expect(body.data.edges[0].childId).toBe("2");
  });

  it("should produce 2 edges when the root material has 2 parents", async () => {
    const PARENT_A: IMaterial = {
      ...RAW_EXTRACTION,
      id: BigInt(10),
      mineralType: "Coltan",
      origin: "North Kivu, DRC",
      parentIds: [],
    };
    const PARENT_B: IMaterial = {
      ...RAW_EXTRACTION,
      id: BigInt(11),
      mineralType: "Tantalum",
      origin: "Demo Mine C, DRC",
      parentIds: [],
    };
    const DERIVED: IMaterial = {
      ...REFINED_LOT,
      id: BigInt(12),
      parentIds: [BigInt(10), BigInt(11)],
    };

    refs.getFullTraceability.mockResolvedValue(
      makeTraceResult([BigInt(10), BigInt(11)])
    );
    refs.getMaterial.mockImplementation((_provider: unknown, id: bigint) => {
      if (id === BigInt(10)) return Promise.resolve(PARENT_A);
      if (id === BigInt(11)) return Promise.resolve(PARENT_B);
      if (id === BigInt(12)) return Promise.resolve(DERIVED);
      return Promise.reject(new Error(`Unexpected id: ${id}`));
    });

    const response = await callGET("12");
    const body = await response.json();

    expect(body.data.edges).toHaveLength(2);
    const edgeKeys = body.data.edges.map(
      (e: { parentId: string; childId: string }) => `${e.parentId}->${e.childId}`
    );
    expect(edgeKeys).toContain("10->12");
    expect(edgeKeys).toContain("11->12");
  });
});

// =============================================================================
// Validation — 400 for invalid materialId param
// =============================================================================

describe("GET /api/trace/[materialId] — 400 validation", () => {
  it("should return 400 when materialId is a non-numeric string", async () => {
    const response = await callGET("abc");
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
    expect(body.error).toContain("abc");
  });

  it("should return 400 when materialId is a float string", async () => {
    const response = await callGET("1.5");
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
    expect(body.error).toContain("1.5");
  });

  it("should return 400 when materialId is a negative integer string", async () => {
    const response = await callGET("-1");
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
  });

  it("should return 400 when materialId is an empty string", async () => {
    const response = await callGET("");
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
  });

  it("should not call any contract function when materialId is invalid", async () => {
    await callGET("not-a-number");

    expect(refs.getFullTraceability).not.toHaveBeenCalled();
    expect(refs.getMaterial).not.toHaveBeenCalled();
  });
});

// =============================================================================
// Error cases
// =============================================================================

describe("GET /api/trace/[materialId] — error handling", () => {
  it("should return 500 with the error message when getMaterial throws MaterialNotFound", async () => {
    // NOTE: The route currently returns 500 for all contract errors.
    // A future improvement could detect "MaterialNotFound" in the catch block
    // and return 404 instead. This test asserts the existing behavior.
    refs.getFullTraceability.mockResolvedValue(makeTraceResult());
    refs.getMaterial.mockRejectedValue(new Error("MaterialNotFound(1)"));

    const response = await callGET("1");
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toContain("MaterialNotFound");
  });

  it("should return 500 with the error message when getFullTraceability throws", async () => {
    refs.getFullTraceability.mockRejectedValue(new Error("RPC connection refused"));

    const response = await callGET("1");
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("RPC connection refused");
  });

  it("should return 500 with a fallback message when a non-Error is thrown", async () => {
    refs.getFullTraceability.mockRejectedValue("unexpected string throw");

    const response = await callGET("1");
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Failed to fetch traceability graph");
  });

  it("should not call getMaterial when getFullTraceability throws", async () => {
    refs.getFullTraceability.mockRejectedValue(new Error("Graph fetch failed"));

    await callGET("1");

    expect(refs.getMaterial).not.toHaveBeenCalled();
  });
});

// =============================================================================
// Edge case — de-duplication when root materialId appears in ancestors array
// =============================================================================

describe("GET /api/trace/[materialId] — de-duplication", () => {
  it("should not produce duplicate nodes when root id appears in the ancestors array", async () => {
    // The contract returns root id=1 in the ancestors list — the route uses a
    // Set to de-duplicate so getMaterial must only be called once.
    refs.getFullTraceability.mockResolvedValue(makeTraceResult([BigInt(1)]));
    refs.getMaterial.mockResolvedValue(RAW_EXTRACTION);

    const response = await callGET("1");
    const body = await response.json();

    expect(body.data.nodes).toHaveLength(1);
    expect(refs.getMaterial).toHaveBeenCalledTimes(1);
  });
});
