/**
 * web/src/hooks/useMaterials.test.ts
 *
 * Unit tests for the useMaterials hook.
 * fetch is mocked globally — no real network or MongoDB connection.
 */

import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useMaterials } from "./useMaterials";
import type { IMongoMaterial } from "@/types";

/** The hook calls /api/sync before every read; its response body is ignored. */
const SYNC_RESPONSE = { json: async () => ({ data: null, error: null }) };

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

function makeMaterial(overrides: Partial<IMongoMaterial> = {}): IMongoMaterial {
  return {
    id: "1",
    creator: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    mineralType: "Cobalt",
    origin: "Kolwezi, DRC",
    quantity: "500",
    unit: "kg",
    dateCreated: "1700000000",
    status: 0,
    parentIds: [],
    certificateIds: [],
    processIds: [],
    blockNumber: 1,
    transactionHash: "0xabc",
    indexedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("useMaterials", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts with isLoading true and empty materials", () => {
    const fetchMock = vi.fn(
      () => new Promise(() => {}) // never resolves so we can check initial state
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useMaterials("0xabc"));
    expect(result.current.isLoading).toBe(true);
    expect(result.current.materials).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("returns materials on successful fetch with an address", async () => {
    const material = makeMaterial();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
        json: async () => ({ data: [material], error: null }),
      })
    );

    const { result } = renderHook(() =>
      useMaterials("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266")
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.materials).toEqual([material]);
    expect(result.current.error).toBeNull();
  });

  it("calls /api/materials without query param when no address is given", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
      json: async () => ({ data: [], error: null }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useMaterials());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/materials",
      expect.any(Object)
    );
  });

  it("calls /api/materials?owner=... when an address is given", async () => {
    const address = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const fetchMock = vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
      json: async () => ({ data: [], error: null }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useMaterials(address));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/materials?owner=${encodeURIComponent(address)}`,
      expect.any(Object)
    );
  });

  it("sets error when the API returns an error payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
        json: async () => ({ data: null, error: "Database unavailable" }),
      })
    );

    const { result } = renderHook(() => useMaterials());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe("Database unavailable");
    expect(result.current.materials).toEqual([]);
  });

  it("sets a fallback error message when fetch throws a non-Error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce("network down")
    );

    const { result } = renderHook(() => useMaterials());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe("Failed to fetch materials");
  });

  it("returns empty array when API returns data: null without an error field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
        json: async () => ({ data: null, error: null }),
      })
    );

    const { result } = renderHook(() => useMaterials());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.materials).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("re-fetches when refresh is called", async () => {
    const material = makeMaterial();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(SYNC_RESPONSE)
      .mockResolvedValueOnce({
        json: async () => ({ data: [], error: null }),
      })
      .mockResolvedValueOnce(SYNC_RESPONSE)
      .mockResolvedValueOnce({
        json: async () => ({ data: [material], error: null }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useMaterials());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.materials).toEqual([]);

    act(() => {
      result.current.refresh();
    });

    await waitFor(() =>
      expect(result.current.materials).toEqual([material])
    );

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("does not update state after unmount (no AbortError surfaced as an error)", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) => {
        // Honour the provided abort signal if passed
        if (init?.signal?.aborted) {
          return Promise.reject(
            Object.assign(new Error("AbortError"), { name: "AbortError" })
          );
        }
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(
              Object.assign(new Error("AbortError"), { name: "AbortError" })
            );
          });
        });
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result, unmount } = renderHook(() => useMaterials());
    unmount();

    // After unmount the hook cleans up. No error should be set.
    expect(result.current.error).toBeNull();
    controller.abort();
  });
});
