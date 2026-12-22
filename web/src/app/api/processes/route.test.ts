/**
 * web/src/app/api/processes/route.test.ts
 *
 * Unit tests for GET /api/processes.
 * Mongoose models and the database connection are mocked — no real MongoDB.
 */

import { NextRequest } from "next/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mock connectToDatabase and ProcessModel before importing the route handler
// ---------------------------------------------------------------------------

vi.mock("@/lib/mongodb", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));

const mockFind = vi.fn();

vi.mock("@/models", () => ({
  ProcessModel: {
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        lean: vi.fn(() => mockFind()),
      })),
    })),
  },
}));

import { GET } from "./route";
import { ProcessModel } from "@/models";
import type { IMongoProcess } from "@/types";

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

function makeProcess(overrides: Partial<IMongoProcess> = {}): IMongoProcess {
  return {
    id: "1",
    materialId: "1",
    processType: "Extraction",
    plant: "0xabcdef1234567890abcdef1234567890abcdef12",
    plantLocation: "Kolwezi, DRC",
    timestamp: "1700000000",
    inputQuantity: "500",
    outputQuantity: "490",
    metadata: "{}",
    blockNumber: 10,
    transactionHash: "0xdeadbeef",
    indexedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function makeRequest(params: Record<string, string>): NextRequest {
  const url = new URL(
    "http://localhost:3000/api/processes?" +
      new URLSearchParams(params).toString()
  );
  return new NextRequest(url);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GET /api/processes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when materialId query param is missing", async () => {
    const req = makeRequest({});
    const res = await GET(req);
    expect(res.status).toBe(400);

    const body = (await res.json()) as { data: null; error: string };
    expect(body.error).toBe("materialId query parameter is required");
    expect(body.data).toBeNull();
  });

  it("returns processes sorted by blockNumber for a valid materialId", async () => {
    const processes = [makeProcess({ id: "1" }), makeProcess({ id: "2" })];
    mockFind.mockResolvedValueOnce(processes);

    const req = makeRequest({ materialId: "1" });
    const res = await GET(req);

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: IMongoProcess[];
      error: null;
    };
    expect(body.error).toBeNull();
    // JSON serialization converts Date to ISO string — compare field-by-field
    expect(body.data).toHaveLength(2);
    expect(body.data[0]!.id).toBe("1");
    expect(body.data[1]!.id).toBe("2");
    expect(body.data[0]!.processType).toBe("Extraction");
    expect(body.data[0]!.materialId).toBe("1");
  });

  it("calls ProcessModel.find with the materialId string", async () => {
    mockFind.mockResolvedValueOnce([]);

    const req = makeRequest({ materialId: "42" });
    await GET(req);

    expect(ProcessModel.find).toHaveBeenCalledWith({ materialId: "42" });
  });

  it("returns an empty array when no processes exist for a material", async () => {
    mockFind.mockResolvedValueOnce([]);

    const req = makeRequest({ materialId: "999" });
    const res = await GET(req);

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: IMongoProcess[];
      error: null;
    };
    expect(body.data).toEqual([]);
  });

  it("returns 500 when the database throws", async () => {
    mockFind.mockRejectedValueOnce(new Error("DB connection lost"));

    const req = makeRequest({ materialId: "1" });
    const res = await GET(req);

    expect(res.status).toBe(500);
    const body = (await res.json()) as { data: null; error: string };
    expect(body.error).toBe("DB connection lost");
    expect(body.data).toBeNull();
  });

  it("returns generic error message when a non-Error is thrown", async () => {
    mockFind.mockRejectedValueOnce("something went wrong");

    const req = makeRequest({ materialId: "1" });
    const res = await GET(req);

    expect(res.status).toBe(500);
    const body = (await res.json()) as { data: null; error: string };
    expect(body.error).toBe("Failed to fetch processes");
  });
});
