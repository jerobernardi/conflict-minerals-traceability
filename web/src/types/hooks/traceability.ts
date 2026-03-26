/**
 * web/src/types/hooks/traceability.ts
 *
 * Return type interface for the useTraceability() hook.
 * Re-exported from "@/types" via index.ts.
 *
 * TraceGraph, TraceNode, and TraceEdge are defined in types/index.ts (Section 4b)
 * alongside the other domain graph types. This file only defines the hook's
 * return shape to follow the mirrored-scaffolding rule (DECISION 6).
 *
 * Note: imports from "@/types" are type-only (erased at compile time).
 * TypeScript handles the circular re-export chain gracefully for pure types.
 */

import type { TraceGraph } from "@/types";

/**
 * Return type of the useTraceability(materialId) hook.
 */
export interface UseTraceabilityResult {
  /** Populated once the /api/trace fetch resolves successfully — null otherwise */
  data: TraceGraph | null;
  /** True while the fetch is in flight */
  loading: boolean;
  /** Human-readable error message if the fetch failed — null otherwise */
  error: string | null;
}
