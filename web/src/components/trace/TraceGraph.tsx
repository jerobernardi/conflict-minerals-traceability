"use client";

/**
 * web/src/components/trace/TraceGraph.tsx
 *
 * Cytoscape.js DAG visualisation for a material traceability graph.
 *
 * - Cytoscape and cytoscape-dagre are imported inside useEffect to avoid SSR.
 * - The dagre layout plugin is registered with a module-level guard flag so
 *   it is only registered once per browser session, even if the component
 *   mounts multiple times.
 * - The cy instance is destroyed in the useEffect cleanup to prevent memory
 *   leaks on unmount or materialId change.
 */

import { useEffect, useRef } from "react";
import type { TraceGraphProps } from "@/types";
import { buildCyElements, getCyStylesheet } from "@/lib/traceTransformer";

/** Guard: tracks whether cytoscape-dagre has already been registered. */
let dagreRegistered = false;

export function TraceGraph({ graph, onNodeSelect }: TraceGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Keep a reference to the container DOM node so the cleanup closure
    // has a stable value even after the ref changes.
    const container = containerRef.current;

    let cyInstance: import("cytoscape").Core | null = null;

    async function initCy(): Promise<void> {
      // Dynamic imports — keeps Cytoscape out of the server bundle.
      const [cytoscapeModule, dagreModule] = await Promise.all([
        import("cytoscape"),
        import("cytoscape-dagre"),
      ]);

      const cytoscape = cytoscapeModule.default;
      // cytoscape-dagre exports itself as `cytoscape.Ext` via @types/cytoscape-dagre.
      const dagre = dagreModule.default;

      // Register the dagre layout extension only once.
      if (!dagreRegistered) {
        cytoscape.use(dagre);
        dagreRegistered = true;
      }

      const elements = buildCyElements(graph);
      const stylesheet = getCyStylesheet();

      // dagre layout options are typed via @types/cytoscape-dagre.
      // DagreLayoutOptions extends ShapedLayoutOptions which is not part of the
      // built-in cytoscape LayoutOptions union — cast via unknown to satisfy the
      // cytoscape init signature while retaining full type safety for our values.
      const dagreLayout: import("cytoscape-dagre").DagreLayoutOptions = {
        name: "dagre",
        rankDir: "TB",
        nodeSep: 60,
        rankSep: 100,
        fit: true,
        padding: 24,
      };

      cyInstance = cytoscape({
        container,
        elements,
        layout: dagreLayout as unknown as import("cytoscape").LayoutOptions,
        // getCyStylesheet() returns (StylesheetStyle | StylesheetCSS)[].
        // The Cytoscape init options accept StylesheetStyle[] which is a
        // superset of what we pass — safe to cast via unknown once.
        style: stylesheet as unknown as import("cytoscape").StylesheetStyle[],
        userZoomingEnabled: true,
        userPanningEnabled: true,
        boxSelectionEnabled: false,
        autounselectify: false,
      });

      // Node tap handler — forwards materialId as a bigint to the parent.
      if (onNodeSelect) {
        cyInstance.on("tap", "node", (event) => {
          const nodeId: string = event.target.id() as string;
          try {
            onNodeSelect(BigInt(nodeId));
          } catch {
            // nodeId was not a valid bigint string — ignore tap.
          }
        });
      }
    }

    void initCy();

    // Cleanup: destroy the cy instance when the component unmounts or when
    // the graph prop changes (new materialId → new graph data → re-render).
    return () => {
      if (cyInstance) {
        cyInstance.destroy();
        cyInstance = null;
      }
    };
    // graph is intentionally included in the dependency array so that when
    // the parent fetches a new materialId the graph is re-rendered.
    // onNodeSelect is a callback — the parent should memoise it with
    // useCallback to prevent unnecessary re-renders.
  }, [graph, onNodeSelect]);

  return (
    <div
      ref={containerRef}
      className="h-[600px] w-full rounded-lg border border-border bg-muted/20"
      aria-label="Material traceability graph"
    />
  );
}
