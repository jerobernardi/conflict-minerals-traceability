/**
 * web/src/types/components/trace.ts
 *
 * Prop interfaces for the traceability graph UI components.
 * Re-exported from "@/types" via index.ts.
 *
 * Note: imports from "@/types" are type-only (erased at compile time).
 */

import type { TraceGraph } from "@/types";

/**
 * Props for the TraceGraph component.
 * Renders a Cytoscape.js DAG from a TraceGraph payload.
 * Client-only — requires "use client".
 */
export interface TraceGraphProps {
  /** The full traceability graph data from useTraceability(). */
  graph: TraceGraph;
  /**
   * Called when the user taps/clicks a node in the graph.
   * Receives the materialId of the selected node.
   */
  onNodeSelect?: (materialId: bigint) => void;
}

/**
 * Props for the TraceNodeDetail side panel.
 * Shows material info, process timeline entries, and certificate badges
 * for the currently selected graph node.
 */
export interface TraceNodeDetailProps {
  /**
   * The materialId of the currently selected node.
   * null when no node is selected — shows "Select a node to view details".
   */
  materialId: bigint | null;
  /** The full graph — used to look up node, process, and certificate data. */
  graph: TraceGraph;
}
