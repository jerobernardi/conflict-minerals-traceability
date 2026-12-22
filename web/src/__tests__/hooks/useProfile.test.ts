/**
 * web/src/__tests__/hooks/useProfile.test.ts
 *
 * Unit tests for web/src/hooks/useProfile.ts.
 *
 * Strategy:
 *  - Global fetch is replaced with vi.stubGlobal so no real HTTP requests are
 *    made. The mock is reset in beforeEach via vi.unstubAllGlobals.
 *  - renderHook + waitFor are used to drive the hook through async state updates.
 *  - ProfileResponse fixtures use plain JS values matching what the API route
 *    would serialise to JSON.
 *  - Tests do NOT exercise the profile page UI — hook state only.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useProfile } from "@/hooks/useProfile";
import type { ProfileResponse } from "@/types";

// =============================================================================
// Fixture helpers
// =============================================================================

const ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const ADDRESS_2 = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

/**
 * Minimal valid ProfileResponse that the API route would return.
 */
function makeProfileResponse(address = ADDRESS): ProfileResponse {
  return {
    actor: {
      actorAddress: address.toLowerCase(),
      name: "Kolwezi Mining Co.",
      role: 1,
      location: "DRC",
      isActive: true,
      isCertifiedIssuer: false,
      status: 1, // ActorStatus.Approved
      blockNumber: 10,
      transactionHash: "0xaaa",
      indexedAt: new Date().toISOString() as unknown as Date,
    },
    ownedMaterials: [
      {
        id: "1",
        creator: address.toLowerCase(),
        mineralType: "Cobalt",
        origin: "Kolwezi",
        quantity: "500",
        unit: "kg",
        dateCreated: "1700000000",
        status: 0,
        parentIds: [],
        certificateIds: [],
        processIds: [],
        blockNumber: 10,
        transactionHash: "0xbbb",
        indexedAt: new Date().toISOString() as unknown as Date,
      },
    ],
    transferredMaterials: [],
    totalCertificates: 3,
    totalProcesses: 5,
  };
}

function makeSuccessResponse(
  data: ProfileResponse
): { data: ProfileResponse; error: null } {
  return { data, error: null };
}

function makeErrorResponse(message: string): { data: null; error: string } {
  return { data: null, error: message };
}

/**
 * Create a mock fetch that resolves with a JSON body and ok: true.
 */
function mockFetchSuccess(body: unknown): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  });
}

/**
 * Create a mock fetch whose response has ok: false and a JSON error field.
 */
function mockFetchApiError(message: string): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: false,
    status: 404,
    json: () => Promise.resolve(makeErrorResponse(message)),
  });
}

/**
 * Create a mock fetch that rejects with a network error.
 */
function mockFetchNetworkError(message: string): ReturnType<typeof vi.fn> {
  return vi.fn().mockRejectedValue(new Error(message));
}

// =============================================================================
// Reset fetch before every test
// =============================================================================

beforeEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// =============================================================================
// describe: useProfile
// =============================================================================

describe("useProfile", () => {
  // ---------------------------------------------------------------------------
  // 1. Null address — initial / idle state
  // ---------------------------------------------------------------------------

  describe("when address is null", () => {
    it("does not trigger a fetch call", () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      renderHook(() => useProfile(null));

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("returns data as null", () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(null));

      expect(result.current.data).toBeNull();
    });

    it("returns loading as false", () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(null));

      expect(result.current.loading).toBe(false);
    });

    it("returns error as null", () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(null));

      expect(result.current.error).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Address provided — fetch call verification
  // ---------------------------------------------------------------------------

  describe("when address is provided", () => {
    it("calls fetch with the correct URL for the given address", async () => {
      const profile = makeProfileResponse(ADDRESS);
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(profile));
      vi.stubGlobal("fetch", fetchSpy);

      renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          `/api/profile?address=${encodeURIComponent(ADDRESS)}`,
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Loading state — in-flight and resolved
  // ---------------------------------------------------------------------------

  describe("loading state", () => {
    it("sets loading to true while the fetch is in flight", async () => {
      let resolveJson!: (v: unknown) => void;
      const pendingJson = new Promise((resolve) => {
        resolveJson = resolve;
      });

      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => pendingJson,
      });
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(true);
      });

      // Unblock to avoid act() warnings on cleanup.
      resolveJson(makeSuccessResponse(makeProfileResponse(ADDRESS)));
    });

    it("sets loading to false after the fetch resolves", async () => {
      const fetchSpy = mockFetchSuccess(
        makeSuccessResponse(makeProfileResponse(ADDRESS))
      );
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Happy path — data populated on success
  // ---------------------------------------------------------------------------

  describe("when fetch succeeds", () => {
    it("populates data with the ProfileResponse on successful fetch", async () => {
      const profile = makeProfileResponse(ADDRESS);
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(profile));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      expect(result.current.data?.actor?.name).toBe("Kolwezi Mining Co.");
      expect(result.current.data?.ownedMaterials).toHaveLength(1);
      expect(result.current.data?.totalCertificates).toBe(3);
      expect(result.current.data?.totalProcesses).toBe(5);
    });

    it("keeps error as null on successful fetch", async () => {
      const fetchSpy = mockFetchSuccess(
        makeSuccessResponse(makeProfileResponse(ADDRESS))
      );
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Error path — API returns an error envelope (non-2xx)
  // ---------------------------------------------------------------------------

  describe("when the API returns an error envelope", () => {
    it("sets error to the message from the API response", async () => {
      const fetchSpy = mockFetchApiError("Actor not found");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Actor not found");
    });

    it("keeps data as null when the API returns an error envelope", async () => {
      const fetchSpy = mockFetchApiError("Actor not found");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.data).toBeNull();
    });

    it("sets loading to false after the API error resolves", async () => {
      const fetchSpy = mockFetchApiError("Something went wrong");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Error path — fetch throws (network error)
  // ---------------------------------------------------------------------------

  describe("when fetch throws a network error", () => {
    it("sets error to the thrown error message", async () => {
      const fetchSpy = mockFetchNetworkError("Network request failed");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Network request failed");
    });

    it("keeps data as null when fetch throws", async () => {
      const fetchSpy = mockFetchNetworkError("Network request failed");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.data).toBeNull();
    });

    it("sets loading to false after a network error", async () => {
      const fetchSpy = mockFetchNetworkError("Connection refused");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });

    it("sets error to fallback message when the thrown value is not an Error instance", async () => {
      const fetchSpy = vi.fn().mockRejectedValue("plain string rejection");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useProfile(ADDRESS));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Failed to fetch profile");
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Address change — previous data cleared, new fetch issued
  // ---------------------------------------------------------------------------

  describe("when address changes", () => {
    it("clears previous data and sets loading to true when address changes", async () => {
      let resolveSecondFetch!: (v: unknown) => void;
      const secondPending = new Promise((resolve) => {
        resolveSecondFetch = resolve;
      });

      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(makeSuccessResponse(makeProfileResponse(ADDRESS))),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => secondPending,
        });
      vi.stubGlobal("fetch", fetchSpy);

      const { result, rerender } = renderHook(
        ({ addr }: { addr: string }) => useProfile(addr),
        { initialProps: { addr: ADDRESS } }
      );

      // Wait for first fetch to complete and data to be populated.
      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      // Change address — triggers the second fetch.
      rerender({ addr: ADDRESS_2 });

      // During the second in-flight fetch, data must be null and loading true.
      await waitFor(() => {
        expect(result.current.loading).toBe(true);
        expect(result.current.data).toBeNull();
      });

      // Unblock the second fetch to avoid act() warnings.
      resolveSecondFetch(
        makeSuccessResponse(makeProfileResponse(ADDRESS_2))
      );

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });

    it("issues a second fetch request when address changes", async () => {
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(makeSuccessResponse(makeProfileResponse(ADDRESS))),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(
              makeSuccessResponse(makeProfileResponse(ADDRESS_2))
            ),
        });
      vi.stubGlobal("fetch", fetchSpy);

      const { rerender } = renderHook(
        ({ addr }: { addr: string }) => useProfile(addr),
        { initialProps: { addr: ADDRESS } }
      );

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(1);
      });

      rerender({ addr: ADDRESS_2 });

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2);
      });

      expect(fetchSpy).toHaveBeenNthCalledWith(
        1,
        `/api/profile?address=${encodeURIComponent(ADDRESS)}`,
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(fetchSpy).toHaveBeenNthCalledWith(
        2,
        `/api/profile?address=${encodeURIComponent(ADDRESS_2)}`,
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    it("populates data with the new address profile after the second fetch", async () => {
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(makeSuccessResponse(makeProfileResponse(ADDRESS))),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(
              makeSuccessResponse(makeProfileResponse(ADDRESS_2))
            ),
        });
      vi.stubGlobal("fetch", fetchSpy);

      const { result, rerender } = renderHook(
        ({ addr }: { addr: string }) => useProfile(addr),
        { initialProps: { addr: ADDRESS } }
      );

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      rerender({ addr: ADDRESS_2 });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
        expect(result.current.data).not.toBeNull();
      });

      // actor.actorAddress in the second response is ADDRESS_2 (lowercased).
      expect(result.current.data!.actor?.actorAddress).toBe(
        ADDRESS_2.toLowerCase()
      );
    });

    it("clears data when address is set back to null", async () => {
      const fetchSpy = mockFetchSuccess(
        makeSuccessResponse(makeProfileResponse(ADDRESS))
      );
      vi.stubGlobal("fetch", fetchSpy);

      const { result, rerender } = renderHook(
        ({ addr }: { addr: string | null }) => useProfile(addr),
        { initialProps: { addr: ADDRESS as string | null } }
      );

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      act(() => {
        rerender({ addr: null });
      });

      expect(result.current.data).toBeNull();
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });
});
