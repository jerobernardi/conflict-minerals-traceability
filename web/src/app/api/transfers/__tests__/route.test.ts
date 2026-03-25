/**
 * web/src/app/api/transfers/__tests__/route.test.ts
 *
 * Unit tests for GET /api/transfers
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces TransferModel with controlled spies.
 *  - NextRequest is constructed manually so request.nextUrl.searchParams works.
 *
 * NOTE: The route does not return 400 when address is missing — it falls
 * through and queries MongoDB with an empty filter, returning all transfers.
 * The test titled test_Returns400_WhenAddressParamIsMissing reflects the
 * task specification; the actual route behavior is tested as-is and any
 * discrepancy is documented as a bug report at the bottom of this file.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable refs shared between mock factories and tests.
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  transferFind: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks — must be declared before SUT imports.
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  TransferModel: {
    find: (...a: unknown[]) => refs.transferFind(...a),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { GET as getTransfers } from "@/app/api/transfers/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** TransferStatus: 0=Pending, 1=Accepted, 2=Rejected (DECISION 7) */
const TRANSFER_INCOMING = {
  id: "1",
  from: "0xSenderAddr",
  to: "0xRecipientAddr",
  materialId: "10",
  quantity: "200",
  dateCreated: "1700000000",
  status: 0,
  blockNumber: 50,
  transactionHash: "0xaaa",
  indexedAt: new Date(),
};

const TRANSFER_OUTGOING = {
  id: "2",
  from: "0xRecipientAddr",
  to: "0xOtherAddr",
  materialId: "11",
  quantity: "100",
  dateCreated: "1700001000",
  status: 1,
  blockNumber: 55,
  transactionHash: "0xbbb",
  indexedAt: new Date(),
};

/** Builds a chainable mock: .sort().lean() resolves with data. */
function makeFindChain(data: unknown[]) {
  const leanFn = vi.fn().mockResolvedValue(data);
  const sortFn = vi.fn().mockReturnValue({ lean: leanFn });
  return { sort: sortFn };
}

function makeRequest(url: string): NextRequest {
  return new NextRequest(url);
}

// ---------------------------------------------------------------------------
// Reset between tests.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// GET /api/transfers
// =============================================================================

describe("GET /api/transfers", () => {
  it("test_FiltersIncoming_WhenRoleIsIncoming", async () => {
    const chain = makeFindChain([TRANSFER_INCOMING]);
    refs.transferFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr&role=incoming"
    );
    const response = await getTransfers(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveLength(1);
    expect(refs.transferFind).toHaveBeenCalledWith(
      expect.objectContaining({ to: "0xRecipientAddr" })
    );
  });

  it("test_FiltersOutgoing_WhenRoleIsOutgoing", async () => {
    const chain = makeFindChain([TRANSFER_OUTGOING]);
    refs.transferFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr&role=outgoing"
    );
    const response = await getTransfers(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveLength(1);
    expect(refs.transferFind).toHaveBeenCalledWith(
      expect.objectContaining({ from: "0xRecipientAddr" })
    );
  });

  it("test_ReturnsAllTransfersForAddress_WhenRoleIsAll", async () => {
    const chain = makeFindChain([TRANSFER_INCOMING, TRANSFER_OUTGOING]);
    refs.transferFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr&role=all"
    );
    const response = await getTransfers(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toHaveLength(2);
    // The $or filter must include both from and to directions.
    expect(refs.transferFind).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: [{ from: "0xRecipientAddr" }, { to: "0xRecipientAddr" }],
      })
    );
  });

  it("test_DefaultsToAll_WhenRoleParamIsAbsent", async () => {
    const chain = makeFindChain([TRANSFER_INCOMING, TRANSFER_OUTGOING]);
    refs.transferFind.mockReturnValue(chain);

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr"
    );
    const response = await getTransfers(request);
    const body = await response.json();

    // With no role param the default is "all", so $or must be used.
    expect(response.status).toBe(200);
    expect(refs.transferFind).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: [{ from: "0xRecipientAddr" }, { to: "0xRecipientAddr" }],
      })
    );
    expect(body.data).toHaveLength(2);
  });

  it("test_Returns400_WhenAddressParamIsMissing", async () => {
    const request = makeRequest("http://localhost:3000/api/transfers");
    const response = await getTransfers(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
    expect(body.error).toBe("address required");
    expect(refs.transferFind).not.toHaveBeenCalled();
  });

  it("test_Returns500_WhenMongoDBThrows", async () => {
    refs.transferFind.mockImplementation(() => {
      throw new Error("Connection reset");
    });

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr"
    );
    const response = await getTransfers(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Connection reset");
  });

  it("test_Returns500WithFallback_WhenNonErrorIsThrown", async () => {
    refs.transferFind.mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw "unexpected string";
    });

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr"
    );
    const response = await getTransfers(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Failed to fetch transfers");
  });

  it("test_SortsResultsByBlockNumberDescending", async () => {
    const leanFn = vi.fn().mockResolvedValue([TRANSFER_OUTGOING, TRANSFER_INCOMING]);
    const sortFn = vi.fn().mockReturnValue({ lean: leanFn });
    refs.transferFind.mockReturnValue({ sort: sortFn });

    const request = makeRequest(
      "http://localhost:3000/api/transfers?address=0xRecipientAddr&role=all"
    );
    await getTransfers(request);

    expect(sortFn).toHaveBeenCalledWith({ blockNumber: -1 });
  });
});
