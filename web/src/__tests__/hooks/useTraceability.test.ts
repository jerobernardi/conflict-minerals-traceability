/**
 * web/src/__tests__/hooks/useTraceability.test.ts
 *
 * Unit tests for web/src/hooks/useTraceability.ts.
 *
 * Strategy:
 *  - Global fetch is replaced with vi.stubGlobal so no real HTTP requests are
 *    made. The mock is reset in beforeEach.
 *  - renderHook + act are used to drive the hook through async state updates.
 *  - TraceGraphSerialized fixtures use decimal strings for all bigint fields, as
 *    the real API route would produce.
 *  - Tests do NOT exercise Cytoscape rendering — hook state only.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useTraceability } from "@/hooks/useTraceability";
import type { TraceGraphSerialized } from "@/types";

// =============================================================================
// Fixture helpers
// =============================================================================

/**
 * Minimal valid TraceGraphSerialized that the API route would return.
 * All bigint-originated fields are decimal strings; enum fields use their
 * uint8 ordinal as a plain number.
 */
function makeSerializedGraph(
  materialId = "42"
): TraceGraphSerialized {
  return {
    nodes: [
      {
        materialId,
        mineralType: "Cobalt",
        origin: "DRC Mine",
        quantity: 500,
        unit: "kg",
        // MaterialStatus.Created = 0
        status: 0,
        creator: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      },
    ],
    edges: [],
    processes: [
      {
        id: "1",
        materialId,
        processType: "Extraction",
        plant: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        plantLocation: "Kolwezi, DRC",
        timestamp: "1700000000",
        inputQuantity: "500",
        outputQuantity: "480",
        metadata: "",
      },
    ],
    certificates: [
      {
        id: "1",
        materialId,
        // CertificateType.Origin = 0
        certificateType: 0,
        issuer: "Example Certifier",
        issuerAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        documentHash: "0xabc123",
        issuedDate: "1700000000",
        expiryDate: "1731536000",
        // CertificateStatus.Valid = 0
        status: 0,
        ipfsCID: "Qm123",
      },
    ],
  };
}

/**
 * Build the envelope shape the API route wraps the graph in.
 */
function makeSuccessResponse(graph: TraceGraphSerialized): { data: TraceGraphSerialized; error: null } {
  return { data: graph, error: null };
}

function makeErrorResponse(message: string): { data: null; error: string } {
  return { data: null, error: message };
}

/**
 * Create a mock fetch that resolves with a JSON body.
 */
function mockFetchSuccess(body: unknown): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  });
}

/**
 * Create a mock fetch whose JSON body contains an error field (non-2xx-style
 * API error returned with a 200 envelope — the hook checks json.error, not
 * res.ok).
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
  // Remove any stubbed fetch so each test starts clean.
  vi.unstubAllGlobals();
});

// =============================================================================
// describe: useTraceability
// =============================================================================

describe("useTraceability", () => {
  // ---------------------------------------------------------------------------
  // 1. Null materialId — initial / idle state
  // ---------------------------------------------------------------------------

  describe("when materialId is null", () => {
    it("returns data as null", () => {
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(makeSerializedGraph()));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(null));

      expect(result.current.data).toBeNull();
    });

    it("returns loading as false", () => {
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(makeSerializedGraph()));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(null));

      expect(result.current.loading).toBe(false);
    });

    it("returns error as null", () => {
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(makeSerializedGraph()));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(null));

      expect(result.current.error).toBeNull();
    });

    it("does not trigger a fetch call", () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      renderHook(() => useTraceability(null));

      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Happy path — materialId provided, fetch resolves successfully
  // ---------------------------------------------------------------------------

  describe("when materialId is provided and fetch succeeds", () => {
    it("sets loading to true immediately after render with a materialId", async () => {
      // Use a promise we control so we can observe loading before it resolves.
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

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      // The fetch is in flight — loading must be true.
      await waitFor(() => {
        expect(result.current.loading).toBe(true);
      });

      // Unblock the fetch so the hook cleanup does not cause issues.
      resolveJson(makeSuccessResponse(makeSerializedGraph()));
    });

    it("calls fetch with the correct URL for the given materialId", async () => {
      const graph = makeSerializedGraph("99");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      renderHook(() => useTraceability(BigInt(99)));

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          "/api/trace/99",
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });

    it("sets loading to false after the fetch resolves", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });

    it("populates data with a deserialized TraceGraph after successful fetch", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      expect(result.current.data?.nodes).toHaveLength(1);
      expect(result.current.data?.processes).toHaveLength(1);
      expect(result.current.data?.certificates).toHaveLength(1);
      expect(result.current.data?.edges).toHaveLength(0);
    });

    it("keeps error as null on successful fetch", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // 3. BigInt deserialisation — string fields from the API become native bigint
  // ---------------------------------------------------------------------------

  describe("BigInt deserialisation", () => {
    it("parses materialId string to bigint in TraceNode", async () => {
      const graph = makeSerializedGraph("12345678901234567890");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() =>
        useTraceability(BigInt("12345678901234567890"))
      );

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      const node = result.current.data!.nodes[0]!;
      expect(typeof node.materialId).toBe("bigint");
      expect(node.materialId).toBe(BigInt("12345678901234567890"));
    });

    it("parses parentId and childId strings to bigint in TraceEdge", async () => {
      const graph = makeSerializedGraph("10");
      graph.edges = [{ parentId: "5", childId: "10" }];
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(10)));

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      const edge = result.current.data!.edges[0]!;
      expect(typeof edge.parentId).toBe("bigint");
      expect(typeof edge.childId).toBe("bigint");
      expect(edge.parentId).toBe(BigInt(5));
      expect(edge.childId).toBe(BigInt(10));
    });

    it("parses IProcess bigint fields (id, materialId, timestamp, quantities) from strings", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      const proc = result.current.data!.processes[0]!;
      expect(typeof proc.id).toBe("bigint");
      expect(typeof proc.materialId).toBe("bigint");
      expect(typeof proc.timestamp).toBe("bigint");
      expect(typeof proc.inputQuantity).toBe("bigint");
      expect(typeof proc.outputQuantity).toBe("bigint");
      expect(proc.id).toBe(BigInt(1));
      expect(proc.inputQuantity).toBe(BigInt(500));
      expect(proc.outputQuantity).toBe(BigInt(480));
    });

    it("parses ICertificate bigint fields (id, materialId, issuedDate, expiryDate) from strings", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      const cert = result.current.data!.certificates[0]!;
      expect(typeof cert.id).toBe("bigint");
      expect(typeof cert.materialId).toBe("bigint");
      expect(typeof cert.issuedDate).toBe("bigint");
      expect(typeof cert.expiryDate).toBe("bigint");
      expect(cert.id).toBe(BigInt(1));
      expect(cert.issuedDate).toBe(BigInt(1700000000));
      expect(cert.expiryDate).toBe(BigInt(1731536000));
    });

    it("preserves non-bigint fields (strings and numbers) unchanged in TraceNode", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      const node = result.current.data!.nodes[0]!;
      expect(node.mineralType).toBe("Cobalt");
      expect(node.origin).toBe("DRC Mine");
      expect(node.quantity).toBe(500);
      expect(node.unit).toBe("kg");
      expect(node.creator).toBe("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Error path — API returns an error envelope
  // ---------------------------------------------------------------------------

  describe("when the API returns an error envelope", () => {
    it("sets error to the message from the API response", async () => {
      const fetchSpy = mockFetchApiError("Material not found");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(999)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Material not found");
    });

    it("keeps data as null when the API returns an error envelope", async () => {
      const fetchSpy = mockFetchApiError("Material not found");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(999)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.data).toBeNull();
    });

    it("sets loading to false after the API error resolves", async () => {
      const fetchSpy = mockFetchApiError("Something went wrong");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(1)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.loading).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Error path — fetch throws (network error)
  // ---------------------------------------------------------------------------

  describe("when fetch throws a network error", () => {
    it("sets error to the thrown error message", async () => {
      const fetchSpy = mockFetchNetworkError("Network request failed");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Network request failed");
    });

    it("keeps data as null when fetch throws", async () => {
      const fetchSpy = mockFetchNetworkError("Network request failed");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.data).toBeNull();
    });

    it("sets loading to false after a network error", async () => {
      const fetchSpy = mockFetchNetworkError("Connection refused");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.loading).toBe(false);
    });

    it("sets error to fallback message when the thrown value is not an Error instance", async () => {
      const fetchSpy = vi.fn().mockRejectedValue("plain string rejection");
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toBe("Failed to fetch traceability graph");
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Re-fetch on materialId change
  // ---------------------------------------------------------------------------

  describe("when materialId changes", () => {
    it("clears previous data and sets loading to true when materialId changes", async () => {
      const graph1 = makeSerializedGraph("1");
      const graph2 = makeSerializedGraph("2");

      // First call: resolve graph1; second call: resolve graph2 (controlled).
      let resolveSecondFetch!: (v: unknown) => void;
      const secondPending = new Promise((resolve) => {
        resolveSecondFetch = resolve;
      });

      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(makeSuccessResponse(graph1)),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => secondPending,
        });
      vi.stubGlobal("fetch", fetchSpy);

      const { result, rerender } = renderHook(
        ({ id }: { id: bigint }) => useTraceability(id),
        { initialProps: { id: BigInt(1) } }
      );

      // Wait for first fetch to complete and data to be populated.
      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      // Change the materialId — triggers the second fetch.
      rerender({ id: BigInt(2) });

      // During the second in-flight fetch, data must be null and loading true.
      await waitFor(() => {
        expect(result.current.loading).toBe(true);
        expect(result.current.data).toBeNull();
      });

      // Unblock the second fetch to avoid act() warnings.
      resolveSecondFetch(makeSuccessResponse(graph2));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });

    it("issues a second fetch request when materialId changes", async () => {
      const graph1 = makeSerializedGraph("1");
      const graph2 = makeSerializedGraph("2");

      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(makeSuccessResponse(graph1)),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(makeSuccessResponse(graph2)),
        });
      vi.stubGlobal("fetch", fetchSpy);

      const { rerender } = renderHook(
        ({ id }: { id: bigint }) => useTraceability(id),
        { initialProps: { id: BigInt(1) } }
      );

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(1);
      });

      rerender({ id: BigInt(2) });

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2);
      });

      expect(fetchSpy).toHaveBeenNthCalledWith(
        1,
        "/api/trace/1",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(fetchSpy).toHaveBeenNthCalledWith(
        2,
        "/api/trace/2",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    it("populates data with the new materialId's graph after the second fetch", async () => {
      const graph1 = makeSerializedGraph("1");
      const graph2 = makeSerializedGraph("2");

      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(makeSuccessResponse(graph1)),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(makeSuccessResponse(graph2)),
        });
      vi.stubGlobal("fetch", fetchSpy);

      const { result, rerender } = renderHook(
        ({ id }: { id: bigint }) => useTraceability(id),
        { initialProps: { id: BigInt(1) } }
      );

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      rerender({ id: BigInt(2) });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
        expect(result.current.data).not.toBeNull();
      });

      // The node's materialId in graph2 is "2" — parsed to BigInt(2).
      expect(result.current.data!.nodes[0]!.materialId).toBe(BigInt(2));
    });

    it("clears data when materialId is set back to null", async () => {
      const graph = makeSerializedGraph("42");
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(graph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result, rerender } = renderHook(
        ({ id }: { id: bigint | null }) => useTraceability(id),
        { initialProps: { id: BigInt(42) as bigint | null } }
      );

      await waitFor(() => {
        expect(result.current.data).not.toBeNull();
      });

      act(() => {
        rerender({ id: null });
      });

      expect(result.current.data).toBeNull();
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Empty graph — API returns valid structure with empty arrays
  // ---------------------------------------------------------------------------

  describe("when the API returns a valid but empty graph", () => {
    it("sets data with empty arrays and does not set an error", async () => {
      const emptyGraph: TraceGraphSerialized = {
        nodes: [],
        edges: [],
        processes: [],
        certificates: [],
      };
      const fetchSpy = mockFetchSuccess(makeSuccessResponse(emptyGraph));
      vi.stubGlobal("fetch", fetchSpy);

      const { result } = renderHook(() => useTraceability(BigInt(42)));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.data).not.toBeNull();
      expect(result.current.data?.nodes).toHaveLength(0);
      expect(result.current.data?.edges).toHaveLength(0);
      expect(result.current.data?.processes).toHaveLength(0);
      expect(result.current.data?.certificates).toHaveLength(0);
      expect(result.current.error).toBeNull();
    });
  });
});
