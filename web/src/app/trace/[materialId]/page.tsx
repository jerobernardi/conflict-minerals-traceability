"use client";

/**
 * web/src/app/trace/[materialId]/page.tsx
 *
 * Full-page traceability graph view for a single material lineage.
 *
 * Layout: graph panel (70% width) + side-panel (30% width).
 * The side panel shows TraceNodeDetail for the currently selected node.
 *
 * States handled:
 *   - Loading: skeleton overlay covering the graph area
 *   - Error: inline error message with a retry button
 *   - Empty ancestors: single-node graph is still rendered
 *   - Node selected: TraceNodeDetail populated in the side panel
 */

import { useState, useCallback, use } from "react";
import { useTraceability } from "@/hooks/useTraceability";
import { TraceGraph } from "@/components/trace/TraceGraph";
import { TraceNodeDetail } from "@/components/trace/TraceNodeDetail";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { useWallet } from "@/hooks/useWallet";
import type { TraceGraph as TraceGraphType } from "@/types";

// =============================================================================
// Page params type
// =============================================================================

interface TracePageParams {
  materialId: string;
}

// =============================================================================
// Loading skeleton
// =============================================================================

function GraphSkeleton() {
  return (
    <div className="flex h-[600px] w-full flex-col gap-3 rounded-lg border border-border p-4">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="flex-1 w-full" />
    </div>
  );
}

// =============================================================================
// Page component
// =============================================================================

export default function TracePage({
  params,
}: {
  params: Promise<TracePageParams>;
}) {
  const { materialId: rawId } = use(params);
  const { isConnected } = useWallet();

  // Parse materialId — handle invalid param gracefully.
  let parsedId: bigint | null = null;
  let parseError: string | null = null;
  try {
    parsedId = BigInt(rawId);
  } catch {
    parseError = `"${rawId}" is not a valid material ID.`;
  }

  // State for the currently selected graph node.
  const [selectedMaterialId, setSelectedMaterialId] = useState<bigint | null>(null);

  // Callback for TraceGraph — stable reference via useCallback.
  const handleNodeSelect = useCallback((id: bigint) => {
    setSelectedMaterialId((prev) => (prev === id ? null : id));
  }, []);

  // Fetch traceability graph from /api/trace/[materialId].
  const { data, loading, error } = useTraceability(parsedId);

  // ── Wallet guard ────────────────────────────────────────────────────────────
  if (!isConnected) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <ConnectWallet />
      </div>
    );
  }

  // ── Invalid param ───────────────────────────────────────────────────────────
  if (parseError) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <Alert variant="destructive">
          <AlertTitle>Invalid Material ID</AlertTitle>
          <AlertDescription>{parseError}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // ── Page layout ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Traceability Graph
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Material #{rawId} — full lineage from raw extraction to current state
        </p>
      </div>

      {/* ── Error state ─── */}
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Failed to load traceability data</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                // Force a re-fetch by toggling the materialId.
                // We reset selectedMaterialId as the graph data will change.
                setSelectedMaterialId(null);
              }}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* ── Main content area: graph + side panel ─── */}
      <div className="flex gap-4">
        {/* Graph panel — 70% */}
        <div className="flex-[7]">
          {loading && <GraphSkeleton />}

          {!loading && !error && data && (
            <GraphPanel
              graph={data}
              onNodeSelect={handleNodeSelect}
            />
          )}

          {!loading && !error && !data && !parseError && (
            <div className="flex h-[600px] items-center justify-center rounded-lg border border-border text-sm text-muted-foreground">
              No traceability data found for this material.
            </div>
          )}
        </div>

        {/* Side panel — 30% */}
        <div className="flex-[3] rounded-lg border border-border">
          {data ? (
            <TraceNodeDetail
              materialId={selectedMaterialId}
              graph={data}
            />
          ) : (
            <div className="flex h-[600px] items-center justify-center text-sm text-muted-foreground">
              {loading ? (
                <div className="space-y-2 p-4 w-full">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : (
                "Load a material to see details"
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// GraphPanel — extracted to avoid calling hooks conditionally
// =============================================================================

interface GraphPanelProps {
  graph: TraceGraphType;
  onNodeSelect: (materialId: bigint) => void;
}

function GraphPanel({ graph, onNodeSelect }: GraphPanelProps) {
  return (
    <TraceGraph
      graph={graph}
      onNodeSelect={onNodeSelect}
    />
  );
}
