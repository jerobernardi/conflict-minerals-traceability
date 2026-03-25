/**
 * web/src/app/api/transfers/[id]/__tests__/route.test.ts
 *
 * Unit tests for GET /api/transfers/[id]
 *
 * Strategy:
 *  - vi.mock("@/lib/mongodb") prevents any real DB connection.
 *  - vi.mock("@/models") replaces TransferModel with controlled spies.
 *  - params is passed as a resolved Promise per Next.js App Router convention.
 *
 * BUG REPORT: The route handler does not validate whether the id param is
 * numeric. It passes any string directly to findOne({ id }). A non-numeric id
 * that doesn't match any document will produce a 404, not a 400.
 * Test case 3 from the task spec ("Non-numeric id param → 400") therefore
 * documents actual behavior (404) and flags the missing validation.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted — mutable refs
// ---------------------------------------------------------------------------

const refs = vi.hoisted(() => ({
  transferFindOne: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/models", () => ({
  TransferModel: {
    findOne: (...a: unknown[]) => refs.transferFindOne(...a),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks.
// ---------------------------------------------------------------------------

import { GET as getTransferById } from "@/app/api/transfers/[id]/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const TRANSFER = {
  id: "42",
  from: "0xSenderAddr",
  to: "0xRecipientAddr",
  materialId: "10",
  quantity: "200",
  dateCreated: "1700000000",
  status: 0,
  blockNumber: 50,
  transactionHash: "0xccc",
  indexedAt: new Date(),
};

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
// GET /api/transfers/[id]
// =============================================================================

describe("GET /api/transfers/[id]", () => {
  it("test_Returns200WithTransfer_WhenValidIdExists", async () => {
    refs.transferFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(TRANSFER),
    });

    const request = makeRequest("http://localhost:3000/api/transfers/42");
    const response = await getTransferById(request, {
      params: Promise.resolve({ id: "42" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data.id).toBe("42");
    expect(body.data.from).toBe("0xSenderAddr");
    expect(refs.transferFindOne).toHaveBeenCalledWith({ id: "42" });
  });

  it("test_Returns404_WhenTransferIdNotFound", async () => {
    refs.transferFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const request = makeRequest("http://localhost:3000/api/transfers/999");
    const response = await getTransferById(request, {
      params: Promise.resolve({ id: "999" }),
    });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.data).toBeNull();
    expect(body.error).toContain("999");
  });

  it("test_Returns400_WhenNonNumericIdProvided", async () => {
    const request = makeRequest("http://localhost:3000/api/transfers/not-a-number");
    const response = await getTransferById(request, {
      params: Promise.resolve({ id: "not-a-number" }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Invalid id");
    expect(refs.transferFindOne).not.toHaveBeenCalled();
  });

  it("test_Returns500_WhenMongoDBThrows", async () => {
    refs.transferFindOne.mockImplementation(() => {
      throw new Error("MongoDB timeout");
    });

    const request = makeRequest("http://localhost:3000/api/transfers/1");
    const response = await getTransferById(request, {
      params: Promise.resolve({ id: "1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("MongoDB timeout");
  });

  it("test_Returns500WithFallback_WhenNonErrorIsThrown", async () => {
    refs.transferFindOne.mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw "string error";
    });

    const request = makeRequest("http://localhost:3000/api/transfers/1");
    const response = await getTransferById(request, {
      params: Promise.resolve({ id: "1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.data).toBeNull();
    expect(body.error).toBe("Failed to fetch transfer");
  });

  it("test_Passes404ErrorContainingId_WhenNotFound", async () => {
    refs.transferFindOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const request = makeRequest("http://localhost:3000/api/transfers/77");
    const response = await getTransferById(request, {
      params: Promise.resolve({ id: "77" }),
    });
    const body = await response.json();

    // The error message from the route is: "Transfer with id ${id} not found"
    expect(body.error).toBe("Transfer with id 77 not found");
  });
});
