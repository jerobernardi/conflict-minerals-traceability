"use client";

/**
 * web/src/hooks/useTraceability.ts
 *
 * Fetches the full traceability graph for a given material ID from the
 * /api/trace/[materialId] route and deserialises all bigint string fields
 * back to native bigint.
 *
 * Signature:
 *   useTraceability(materialId: bigint | null): UseTraceabilityResult
 *
 * Returns: { data: TraceGraph | null; loading: boolean; error: string | null }
 *
 * Rules:
 *   - Does NOT use useContract — reads via the API route, not direct wallet interaction.
 *   - Fetches only when materialId is non-null.
 *   - Cancels in-flight requests on materialId change or component unmount.
 *   - All bigint string fields from the API response are parsed with BigInt().
 */

import { useState, useEffect } from "react";
import type {
  UseTraceabilityResult,
  TraceGraph,
  TraceNode,
  TraceEdge,
  IProcess,
  ICertificate,
  TraceGraphSerialized,
  MaterialStatus,
  CertificateType,
  CertificateStatus,
} from "@/types";

// =============================================================================
// Deserialisation helpers
// Parse bigint decimal strings back to native bigint after JSON transport.
// =============================================================================

function deserializeNode(raw: TraceGraphSerialized["nodes"][number]): TraceNode {
  return {
    materialId: BigInt(raw.materialId),
    mineralType: raw.mineralType,
    origin: raw.origin,
    quantity: raw.quantity,
    unit: raw.unit,
    status: raw.status as MaterialStatus,
    creator: raw.creator,
  };
}

function deserializeEdge(raw: TraceGraphSerialized["edges"][number]): TraceEdge {
  return {
    parentId: BigInt(raw.parentId),
    childId: BigInt(raw.childId),
  };
}

function deserializeProcess(
  raw: TraceGraphSerialized["processes"][number]
): IProcess {
  return {
    id: BigInt(raw.id),
    materialId: BigInt(raw.materialId),
    processType: raw.processType,
    plant: raw.plant,
    plantLocation: raw.plantLocation,
    timestamp: BigInt(raw.timestamp),
    inputQuantity: BigInt(raw.inputQuantity),
    outputQuantity: BigInt(raw.outputQuantity),
    metadata: raw.metadata,
  };
}

function deserializeCertificate(
  raw: TraceGraphSerialized["certificates"][number]
): ICertificate {
  return {
    id: BigInt(raw.id),
    materialId: BigInt(raw.materialId),
    certificateType: raw.certificateType as CertificateType,
    issuer: raw.issuer,
    issuerAddress: raw.issuerAddress,
    documentHash: raw.documentHash,
    issuedDate: BigInt(raw.issuedDate),
    expiryDate: BigInt(raw.expiryDate),
    status: raw.status as CertificateStatus,
    ipfsCID: raw.ipfsCID,
  };
}

function deserializeGraph(raw: TraceGraphSerialized): TraceGraph {
  return {
    nodes: raw.nodes.map(deserializeNode),
    edges: raw.edges.map(deserializeEdge),
    processes: raw.processes.map(deserializeProcess),
    certificates: raw.certificates.map(deserializeCertificate),
  };
}

// =============================================================================
// Hook
// =============================================================================

export function useTraceability(materialId: bigint | null): UseTraceabilityResult {
  const [data, setData] = useState<TraceGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Do nothing if no materialId is provided
    if (materialId === null) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    // Capture non-null value so the async closure does not re-evaluate the
    // outer `materialId` variable (which TypeScript cannot narrow inside async).
    const idString = materialId.toString();

    async function fetchTrace(): Promise<void> {
      setLoading(true);
      setError(null);
      setData(null);

      try {
        const res = await fetch(
          `/api/trace/${idString}`,
          { signal: controller.signal }
        );

        const json = (await res.json()) as
          | { data: TraceGraphSerialized; error: null }
          | { data: null; error: string };

        if (json.error) {
          throw new Error(json.error);
        }

        if (json.data) {
          setData(deserializeGraph(json.data));
        } else {
          setData(null);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch traceability graph"
        );
      } finally {
        setLoading(false);
      }
    }

    void fetchTrace();

    return () => {
      controller.abort();
    };
  }, [materialId]);

  return { data, loading, error };
}
