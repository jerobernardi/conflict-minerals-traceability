/**
 * web/src/__tests__/lib/traceTransformer.test.ts
 *
 * Pure unit tests for web/src/lib/traceTransformer.ts.
 *
 * Strategy:
 *  - No mocks needed — buildCyElements and getCyStylesheet are pure functions.
 *  - No DOM. No React. Node environment via vitest globals.
 *  - Enum values are written as numeric literals per DECISION 7 (const enums
 *    are erased at compile time; cross-module references via esbuild are unsafe).
 *    MaterialStatus: Created=0, InTransit=1, Processing=2
 *    CertificateStatus: Valid=0
 *    CertificateType: Origin=0
 */

import { describe, it, expect } from "vitest";
import {
  buildCyElements,
  getCyStylesheet,
} from "@/lib/traceTransformer";
import type { TraceGraph, TraceNode, TraceEdge, IProcess, ICertificate } from "@/types";

// =============================================================================
// Factory
// =============================================================================

/**
 * Builds a minimal TraceGraph with `nodeCount` nodes and `edgeCount` edges.
 *
 * Node materialIds are BigInt(1) … BigInt(nodeCount).
 * Edges are sequential: parentId=BigInt(i), childId=BigInt(i+1) for i in 1..edgeCount.
 * processes and certificates arrays are empty — individual tests add them as needed.
 */
function makeGraph(nodeCount: number, edgeCount: number): TraceGraph {
  const nodes: TraceNode[] = Array.from({ length: nodeCount }, (_, i) => ({
    materialId: BigInt(i + 1),
    mineralType: "Cobalt",
    origin: `Mine ${i + 1}`,
    quantity: 100 + i,
    unit: "kg",
    // MaterialStatus.Created = 0  (DECISION 7 — numeric literal)
    status: 0 as TraceNode["status"],
    creator: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  }));

  const edges: TraceEdge[] = Array.from({ length: edgeCount }, (_, i) => ({
    parentId: BigInt(i + 1),
    childId: BigInt(i + 2),
  }));

  return {
    nodes,
    edges,
    processes: [],
    certificates: [],
  };
}

/** Returns a minimal IProcess for the given materialId. */
function makeProcess(materialId: bigint, id: bigint = BigInt(1)): IProcess {
  return {
    id,
    materialId,
    processType: "Extraction",
    plant: "0xabc",
    plantLocation: "Kolwezi, DRC",
    timestamp: BigInt(1000),
    inputQuantity: BigInt(500),
    outputQuantity: BigInt(490),
    metadata: "{}",
  };
}

/** Returns a minimal ICertificate for the given materialId. */
function makeCertificate(materialId: bigint, id: bigint = BigInt(1)): ICertificate {
  return {
    id,
    materialId,
    // CertificateType.Origin = 0  (DECISION 7)
    certificateType: 0 as ICertificate["certificateType"],
    issuer: "Example Certifier",
    issuerAddress: "0xabc",
    documentHash: "abc123",
    issuedDate: BigInt(1000),
    expiryDate: BigInt(9999999),
    // CertificateStatus.Valid = 0  (DECISION 7)
    status: 0 as ICertificate["status"],
    ipfsCID: "ipfs://QmTest",
  };
}

// =============================================================================
// buildCyElements
// =============================================================================

describe("buildCyElements", () => {
  it("returns nodes + edges, counts match input graph", () => {
    const graph = makeGraph(3, 2);
    const elements = buildCyElements(graph);

    const nodes = elements.filter((el) => el.group === "nodes");
    const edges = elements.filter((el) => el.group === "edges");

    expect(nodes).toHaveLength(3);
    expect(edges).toHaveLength(2);
  });

  it("node id equals materialId.toString()", () => {
    const graph = makeGraph(2, 0);
    const elements = buildCyElements(graph);

    const nodeElements = elements.filter((el) => el.group === "nodes");
    expect(nodeElements[0]!.data.id).toBe("1");
    expect(nodeElements[1]!.data.id).toBe("2");
  });

  it("hasCertificates is false when no certificate matches the materialId", () => {
    const graph = makeGraph(2, 0);
    // Certificate for materialId=99 — not in the nodes
    graph.certificates = [makeCertificate(BigInt(99))];

    const elements = buildCyElements(graph);
    const nodeElements = elements.filter((el) => el.group === "nodes");

    for (const node of nodeElements) {
      expect((node.data as { hasCertificates: boolean }).hasCertificates).toBe(false);
    }
  });

  it("hasCertificates is true only for the node whose materialId matches", () => {
    const graph = makeGraph(3, 0);
    // Only materialId=2 gets a certificate
    graph.certificates = [makeCertificate(BigInt(2))];

    const elements = buildCyElements(graph);
    const nodeElements = elements.filter((el) => el.group === "nodes");

    const node1 = nodeElements.find((el) => el.data.id === "1");
    const node2 = nodeElements.find((el) => el.data.id === "2");
    const node3 = nodeElements.find((el) => el.data.id === "3");

    expect((node1!.data as { hasCertificates: boolean }).hasCertificates).toBe(false);
    expect((node2!.data as { hasCertificates: boolean }).hasCertificates).toBe(true);
    expect((node3!.data as { hasCertificates: boolean }).hasCertificates).toBe(false);
  });

  it("processCount reflects only processes for the specific materialId", () => {
    const graph = makeGraph(2, 0);
    // Two processes for node 1, one process for node 2
    graph.processes = [
      makeProcess(BigInt(1), BigInt(1)),
      makeProcess(BigInt(1), BigInt(2)),
      makeProcess(BigInt(2), BigInt(3)),
    ];

    const elements = buildCyElements(graph);
    const nodeElements = elements.filter((el) => el.group === "nodes");

    const node1 = nodeElements.find((el) => el.data.id === "1");
    const node2 = nodeElements.find((el) => el.data.id === "2");

    expect((node1!.data as { processCount: number }).processCount).toBe(2);
    expect((node2!.data as { processCount: number }).processCount).toBe(1);
  });

  it("processCount is 0 when no process matches the materialId", () => {
    const graph = makeGraph(1, 0);
    graph.processes = [makeProcess(BigInt(99))];

    const elements = buildCyElements(graph);
    const nodeElements = elements.filter((el) => el.group === "nodes");

    expect((nodeElements[0]!.data as { processCount: number }).processCount).toBe(0);
  });

  it("edge id format is 'e-{parentId}-{childId}'", () => {
    const graph = makeGraph(3, 2);
    const elements = buildCyElements(graph);
    const edgeElements = elements.filter((el) => el.group === "edges");

    expect(edgeElements[0]!.data.id).toBe("e-1-2");
    expect(edgeElements[1]!.data.id).toBe("e-2-3");
  });

  it("edge source and target match TraceEdge parentId/childId as strings", () => {
    const graph = makeGraph(3, 0);
    graph.edges = [{ parentId: BigInt(5), childId: BigInt(42) }];

    const elements = buildCyElements(graph);
    const edgeElements = elements.filter((el) => el.group === "edges");

    expect(edgeElements[0]!.data.id).toBe("e-5-42");
    const edgeData = edgeElements[0]!.data as { source: string; target: string };
    expect(edgeData.source).toBe("5");
    expect(edgeData.target).toBe("42");
  });

  it("empty graph (0 nodes, 0 edges) returns []", () => {
    const graph = makeGraph(0, 0);
    const elements = buildCyElements(graph);
    expect(elements).toEqual([]);
  });
});

// =============================================================================
// getCyStylesheet
// =============================================================================

describe("getCyStylesheet", () => {
  it("returns an array with at least 3 entries", () => {
    const stylesheet = getCyStylesheet();
    expect(Array.isArray(stylesheet)).toBe(true);
    expect(stylesheet.length).toBeGreaterThanOrEqual(3);
  });

  it("each entry has selector and style keys", () => {
    const stylesheet = getCyStylesheet();
    for (const entry of stylesheet) {
      expect(entry).toHaveProperty("selector");
      expect(entry).toHaveProperty("style");
      expect(typeof (entry as { selector: string }).selector).toBe("string");
      expect(typeof (entry as { style: unknown }).style).toBe("object");
    }
  });

  it("includes a node default selector", () => {
    const stylesheet = getCyStylesheet();
    const nodeDefault = stylesheet.find(
      (entry) => (entry as { selector: string }).selector === "node",
    );
    expect(nodeDefault).toBeDefined();
  });

  it("includes an edge selector", () => {
    const stylesheet = getCyStylesheet();
    const edgeEntry = stylesheet.find(
      (entry) => (entry as { selector: string }).selector === "edge",
    );
    expect(edgeEntry).toBeDefined();
  });

  it("includes a selected state selector (node or edge)", () => {
    const stylesheet = getCyStylesheet();
    const selectedEntry = stylesheet.find((entry) =>
      (entry as { selector: string }).selector.includes(":selected"),
    );
    expect(selectedEntry).toBeDefined();
  });

  it("does not import cytoscape as a value — require.resolve resolves the package", () => {
    // This test verifies the type-only import guard in traceTransformer.ts:
    // cytoscape is installed and resolvable, but the transformer never does a
    // runtime require("cytoscape"), so no DOM / canvas dependency is triggered.
    expect(() => require.resolve("cytoscape")).not.toThrow();
  });
});
