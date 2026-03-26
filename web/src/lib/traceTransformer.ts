/**
 * web/src/lib/traceTransformer.ts
 *
 * Pure transformation logic — converts a TraceGraph into Cytoscape element
 * definitions and stylesheet rules.
 *
 * No React. No side effects. No DOM access.
 * Every export is named (no default export).
 * Unit-testable in Node without a DOM.
 *
 * Cytoscape is only imported as a type — the actual runtime import happens in
 * the graph component (Atom 3).
 */

import type { StylesheetStyle, StylesheetCSS } from "cytoscape";
type Stylesheet = StylesheetStyle | StylesheetCSS;
import type { TraceGraph } from "@/types";

// =============================================================================
// Cy element data interfaces
// =============================================================================

export interface CyNodeData {
  /** materialId.toString() */
  id: string;
  /** "{mineralType}\n{origin}" */
  label: string;
  mineralType: string;
  /** uint8 ordinal of MaterialStatus — stored as number for JSON serialisability */
  status: number;
  quantity: number;
  unit: string;
  hasCertificates: boolean;
  processCount: number;
}

export interface CyEdgeData {
  /** "e-{parentId}-{childId}" */
  id: string;
  source: string;
  target: string;
}

export type CyElement =
  | { group: "nodes"; data: CyNodeData }
  | { group: "edges"; data: CyEdgeData };

// =============================================================================
// buildCyElements
// =============================================================================

/**
 * Converts a TraceGraph (from useTraceability) into a flat array of Cytoscape
 * element definitions ready to pass to `cy.add()` or the `elements` prop.
 *
 * - One node per TraceNode in graph.nodes
 * - One edge per TraceEdge in graph.edges
 * - hasCertificates: true if any ICertificate.materialId matches this node
 * - processCount: number of IProcess records whose materialId matches this node
 */
export function buildCyElements(graph: TraceGraph): CyElement[] {
  const elements: CyElement[] = [];

  for (const node of graph.nodes) {
    const nodeId = node.materialId.toString();

    const hasCertificates = graph.certificates.some(
      (c) => c.materialId === node.materialId,
    );

    const processCount = graph.processes.filter(
      (p) => p.materialId === node.materialId,
    ).length;

    elements.push({
      group: "nodes",
      data: {
        id: nodeId,
        label: `${node.mineralType}\n${node.origin}`,
        mineralType: node.mineralType,
        // MaterialStatus is a const enum — store the numeric value directly
        // (DECISION 7: const enums are erased at compile time)
        status: node.status as number,
        quantity: node.quantity,
        unit: node.unit,
        hasCertificates,
        processCount,
      },
    });
  }

  for (const edge of graph.edges) {
    const source = edge.parentId.toString();
    const target = edge.childId.toString();

    elements.push({
      group: "edges",
      data: {
        id: `e-${source}-${target}`,
        source,
        target,
      },
    });
  }

  return elements;
}

// =============================================================================
// Status colour map
// Numeric literals used because MaterialStatus is a const enum (DECISION 7).
// MaterialStatus.Created=0, InTransit=1, Processing=2, QualityCheck=3,
// Finished=4, Delivered=5
// =============================================================================

const STATUS_COLORS: Record<number, string> = {
  0: "#9ca3af", // Created    → gray-400
  1: "#3b82f6", // InTransit  → blue-500
  2: "#eab308", // Processing → yellow-500
  3: "#f97316", // QualityCheck → orange-500
  4: "#22c55e", // Finished   → green-500
  5: "#14b8a6", // Delivered  → teal-500
};

// =============================================================================
// getCyStylesheet
// =============================================================================

/**
 * Returns the Cytoscape stylesheet for the traceability graph.
 *
 * Uses a type-only import of Stylesheet — cytoscape is NOT imported at the
 * top level. The stylesheet array is constructed as plain objects that satisfy
 * the Stylesheet shape; the component (Atom 3) passes this to Cytoscape.
 */
export function getCyStylesheet(): Stylesheet[] {
  const statusRules: Stylesheet[] = Object.entries(STATUS_COLORS).map(
    ([statusOrdinal, color]) => ({
      selector: `node[status = ${statusOrdinal}]`,
      style: {
        "background-color": color,
      } as Record<string, string>,
    }),
  );

  return [
    // ── Default node ─────────────────────────────────────────────────────────
    {
      selector: "node",
      style: {
        shape: "round-rectangle",
        "background-color": "#9ca3af",
        label: "data(label)",
        "text-wrap": "wrap",
        "text-valign": "center",
        "text-halign": "center",
        color: "#ffffff",
        "font-size": "11px",
        "font-weight": "bold",
        width: "120px",
        height: "50px",
        "border-width": "2px",
        "border-color": "transparent",
        "text-outline-width": "0px",
        padding: "6px",
      } as Record<string, string>,
    },

    // ── Node colour by status ─────────────────────────────────────────────────
    ...statusRules,

    // ── Node with certificates: green border ─────────────────────────────────
    {
      selector: "node[?hasCertificates]",
      style: {
        "border-width": "3px",
        "border-color": "#16a34a", // green-600
        "border-style": "solid",
      } as Record<string, string>,
    },

    // ── Selected node highlight ───────────────────────────────────────────────
    {
      selector: "node:selected",
      style: {
        "border-width": "3px",
        "border-color": "#f59e0b", // amber-400
        "border-style": "solid",
        "overlay-color": "#f59e0b",
        "overlay-padding": "4px",
        "overlay-opacity": "0.15",
      } as Record<string, string>,
    },

    // ── Default edge ──────────────────────────────────────────────────────────
    {
      selector: "edge",
      style: {
        width: "2px",
        "line-color": "#9ca3af",       // gray-400
        "target-arrow-color": "#9ca3af",
        "target-arrow-shape": "triangle",
        "arrow-scale": "1.2",
        "curve-style": "bezier",
        opacity: "0.8",
      } as Record<string, string>,
    },

    // ── Selected edge ─────────────────────────────────────────────────────────
    {
      selector: "edge:selected",
      style: {
        "line-color": "#f59e0b",
        "target-arrow-color": "#f59e0b",
        opacity: "1",
      } as Record<string, string>,
    },
  ];
}
