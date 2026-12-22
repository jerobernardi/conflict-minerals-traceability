/**
 * web/src/hooks/__tests__/useTransfers.test.ts
 *
 * Unit tests for web/src/hooks/useTransfers.ts.
 *
 * Strategy:
 *  - fetch is stubbed globally via vi.stubGlobal — no real network.
 *  - The hook is tested via renderHook from @testing-library/react.
 *  - Transfers are split client-side by the hook after a single /api/transfers?role=all fetch.
 *  - address comparison is case-insensitive (the hook normalises with .toLowerCase()).
 */

import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useTransfers } from "@/hooks/useTransfers";
import type { IMongoTransfer } from "@/types";

/** The hook calls /api/sync before every read; its response body is ignored. */
const SYNC_RESPONSE = { json: async () => ({ data: null, error: null }) };

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const ADDRESS = "0xRecipientAddr";
const ADDRESS_LOWER = ADDRESS.toLowerCase();

function makeTransfer(overrides: Partial<IMongoTransfer> = {}): IMongoTransfer {
  return {
    id: "1",
    from: "0xSenderAddr",
    to: ADDRESS,
    materialId: "10",
    quantity: "200",
    dateCreated: "1700000000",
    status: 0,
    blockNumber: 50,
    transactionHash: "0xaaa",
    indexedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

/** Returns a mock fetch response that resolves with the given payload. */
function mockFetch(data: IMongoTransfer[], error: string | null = null) {
  return vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
    json: async () => ({ data, error }),
  });
}

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.restoreAllMocks();
});

// =============================================================================
// describe: useTransfers
// =============================================================================

describe("useTransfers", () => {
  // --------------------------------------------------------------------------
  // Initial state
  // --------------------------------------------------------------------------

  it("test_ReturnsEmptyArraysAndNotLoading_WhenAddressIsUndefined", () => {
    const { result } = renderHook(() => useTransfers(undefined));

    expect(result.current.incoming).toEqual([]);
    expect(result.current.outgoing).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("test_ReturnsIsLoadingTrue_WhenFetchIsInFlight", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {}))); // never resolves

    const { result } = renderHook(() => useTransfers(ADDRESS));

    expect(result.current.isLoading).toBe(true);
  });

  it("test_InitialEmptyArrays_BeforeFetchResolves", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));

    const { result } = renderHook(() => useTransfers(ADDRESS));

    expect(result.current.incoming).toEqual([]);
    expect(result.current.outgoing).toEqual([]);
  });

  // --------------------------------------------------------------------------
  // Successful fetch
  // --------------------------------------------------------------------------

  it("test_SplitsIncoming_WhenToAddressMatchesHook", async () => {
    const incoming = makeTransfer({ to: ADDRESS, from: "0xOtherAddr" });
    vi.stubGlobal("fetch", mockFetch([incoming]));

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.incoming).toHaveLength(1);
    expect(result.current.incoming[0]?.id).toBe("1");
    expect(result.current.outgoing).toHaveLength(0);
  });

  it("test_SplitsOutgoing_WhenFromAddressMatchesHook", async () => {
    const outgoing = makeTransfer({ from: ADDRESS, to: "0xOtherAddr" });
    vi.stubGlobal("fetch", mockFetch([outgoing]));

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.outgoing).toHaveLength(1);
    expect(result.current.outgoing[0]?.id).toBe("1");
    expect(result.current.incoming).toHaveLength(0);
  });

  it("test_SplitTransfers_ByDirectionCorrectly", async () => {
    const incomingTransfer = makeTransfer({
      id: "10",
      from: "0xSenderAddr",
      to: ADDRESS,
    });
    const outgoingTransfer = makeTransfer({
      id: "20",
      from: ADDRESS,
      to: "0xOtherAddr",
    });
    vi.stubGlobal("fetch", mockFetch([incomingTransfer, outgoingTransfer]));

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.incoming).toHaveLength(1);
    expect(result.current.incoming[0]?.id).toBe("10");
    expect(result.current.outgoing).toHaveLength(1);
    expect(result.current.outgoing[0]?.id).toBe("20");
  });

  it("test_SplitsCorrectly_WithCaseInsensitiveAddressComparison", async () => {
    // The transfer uses uppercase; the hook is called with a lowercase address.
    const incomingTransfer = makeTransfer({
      id: "5",
      from: "0xSenderAddr",
      to: ADDRESS.toUpperCase(),
    });
    vi.stubGlobal("fetch", mockFetch([incomingTransfer]));

    const { result } = renderHook(() => useTransfers(ADDRESS_LOWER));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.incoming).toHaveLength(1);
    expect(result.current.outgoing).toHaveLength(0);
  });

  it("test_ReturnsEmptyArrays_WhenAPIReturnsNoTransfers", async () => {
    vi.stubGlobal("fetch", mockFetch([]));

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.incoming).toEqual([]);
    expect(result.current.outgoing).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("test_FetchesCorrectURL_WithAddressAndRoleAll", async () => {
    const fetchMock = mockFetch([]);
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/transfers?address=${encodeURIComponent(ADDRESS)}&role=all`,
      expect.any(Object)
    );
  });

  // --------------------------------------------------------------------------
  // Error states
  // --------------------------------------------------------------------------

  it("test_SetsError_WhenAPIReturnsErrorPayload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(SYNC_RESPONSE).mockResolvedValueOnce({
        json: async () => ({ data: null, error: "Database unavailable" }),
      })
    );

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe("Database unavailable");
    expect(result.current.incoming).toEqual([]);
    expect(result.current.outgoing).toEqual([]);
  });

  it("test_SetsError_WhenFetchThrows", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(new Error("Network failure"))
    );

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe("Network failure");
  });

  it("test_SetsFallbackError_WhenFetchThrowsNonError", async () => {
     
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce("string error"));

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe("Failed to fetch transfers");
  });

  it("test_DoesNotSetAbortError_WhenHookUnmounts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(
              Object.assign(new Error("AbortError"), { name: "AbortError" })
            );
          });
        });
      })
    );

    const { result, unmount } = renderHook(() => useTransfers(ADDRESS));
    unmount();

    // After unmount the abort fires but must not surface as an error.
    expect(result.current.error).toBeNull();
  });

  // --------------------------------------------------------------------------
  // refetch
  // --------------------------------------------------------------------------

  it("test_RefetchTriggersNewFetch", async () => {
    const firstTransfer = makeTransfer({ id: "1" });
    const secondTransfer = makeTransfer({ id: "2" });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(SYNC_RESPONSE)
      .mockResolvedValueOnce({
        json: async () => ({ data: [firstTransfer], error: null }),
      })
      .mockResolvedValueOnce(SYNC_RESPONSE)
      .mockResolvedValueOnce({
        json: async () => ({ data: [firstTransfer, secondTransfer], error: null }),
      });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useTransfers(ADDRESS));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.incoming).toHaveLength(1);

    act(() => {
      result.current.refetch();
    });

    await waitFor(() =>
      expect(result.current.incoming).toHaveLength(2)
    );

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("test_RefetchIsStableFunction", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));

    const { result, rerender } = renderHook(() => useTransfers(ADDRESS));
    const firstRef = result.current.refetch;
    rerender();

    // useCallback should guarantee identity across re-renders with no dep change.
    expect(result.current.refetch).toBe(firstRef);
  });

  // --------------------------------------------------------------------------
  // address changes
  // --------------------------------------------------------------------------

  it("test_ReturnsEmptyArrays_WhenAddressChangesToUndefined", async () => {
    vi.stubGlobal("fetch", mockFetch([makeTransfer()]));

    // Use a ref-based wrapper to avoid exactOptionalPropertyTypes conflict
    // when changing from a defined string to undefined.
    let currentAddress: string | undefined = ADDRESS;

    const { result, rerender } = renderHook(() => useTransfers(currentAddress));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.incoming).toHaveLength(1);

    currentAddress = undefined;
    rerender();

    expect(result.current.incoming).toEqual([]);
    expect(result.current.outgoing).toEqual([]);
  });
});
