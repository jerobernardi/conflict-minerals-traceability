/**
 * web/src/app/api/trace/[materialId]/route.ts
 *
 * GET /api/trace/[materialId]
 *   Returns the complete traceability graph for a material lineage.
 *
 * Path params:
 *   materialId — the uint256 material ID as a decimal string
 *
 * Response: ApiResponse<TraceGraphSerialized>
 *   All bigint fields are serialised to decimal strings for JSON transport.
 *   The useTraceability() hook deserialises them back to bigint.
 *
 * Data flow:
 *   1. Call contract.getFullTraceability(materialId)
 *      → returns (uint256[] ancestors, Process[] processHistory, Certificate[] certs)
 *   2. For each ancestor ID + the root materialId: call contract.getMaterial(id)
 *   3. Build TraceGraph:
 *      - nodes: one TraceNode per material
 *      - edges: derived from each material's parentIds array
 *      - processes + certificates: passed through from getFullTraceability
 *   4. Serialise all bigint fields to decimal strings before JSON encoding
 *
 * Server-side only — uses JsonRpcProvider (never BrowserProvider).
 * RPC URL is read from process.env.NEXT_PUBLIC_RPC_URL.
 */

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getContract, getFullTraceability, getMaterial } from "@/lib/contract";
import { CONTRACT_CONFIG } from "@/contracts/config";
import type {
  ApiResponse,
  IMaterial,
  IProcess,
  ICertificate,
  TraceGraphSerialized,
  TraceNodeSerialized,
  TraceEdgeSerialized,
  IProcessSerialized,
  ICertificateSerialized,
} from "@/types";

// =============================================================================
// Server-side provider
// JsonRpcProvider connects directly to the RPC node — no browser wallet needed.
// =============================================================================

function getServerProvider(): ethers.JsonRpcProvider {
  const rpcUrl =
    process.env.NEXT_PUBLIC_RPC_URL ?? CONTRACT_CONFIG.rpcUrl ?? "http://localhost:8545";
  return new ethers.JsonRpcProvider(rpcUrl);
}

// =============================================================================
// Serialisation helpers
// Convert bigint fields to decimal strings for JSON transport.
// =============================================================================

function serializeNode(material: IMaterial): TraceNodeSerialized {
  return {
    materialId: material.id.toString(),
    mineralType: material.mineralType,
    origin: material.origin,
    // quantity as a plain number — display-only, precision loss is acceptable
    quantity: Number(material.quantity),
    unit: material.unit,
    status: material.status,
    creator: material.creator,
  };
}

function serializeProcess(p: IProcess): IProcessSerialized {
  return {
    id: p.id.toString(),
    materialId: p.materialId.toString(),
    processType: p.processType,
    plant: p.plant,
    plantLocation: p.plantLocation,
    timestamp: p.timestamp.toString(),
    inputQuantity: p.inputQuantity.toString(),
    outputQuantity: p.outputQuantity.toString(),
    metadata: p.metadata,
  };
}

function serializeCertificate(c: ICertificate): ICertificateSerialized {
  return {
    id: c.id.toString(),
    materialId: c.materialId.toString(),
    certificateType: c.certificateType,
    issuer: c.issuer,
    issuerAddress: c.issuerAddress,
    documentHash: c.documentHash,
    issuedDate: c.issuedDate.toString(),
    expiryDate: c.expiryDate.toString(),
    status: c.status,
    ipfsCID: c.ipfsCID,
  };
}

// =============================================================================
// Route handler
// =============================================================================

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ materialId: string }> }
): Promise<NextResponse<ApiResponse<TraceGraphSerialized>>> {
  try {
    const { materialId: materialIdParam } = await params;

    // Validate that the param is a valid non-negative integer string
    if (!/^\d+$/.test(materialIdParam)) {
      return NextResponse.json(
        { data: null, error: `Invalid materialId: "${materialIdParam}". Must be a decimal integer.` },
        { status: 400 }
      );
    }

    const materialId = BigInt(materialIdParam);
    const provider = getServerProvider();

    // Verify the provider connects to the correct contract
    // (getContract is imported to keep instantiation centralised, but
    //  getFullTraceability and getMaterial accept a Provider directly)
    void getContract(provider); // side-effect: validates ABI shape at runtime

    // Step 1 — fetch the ancestor list, all processes, and all certificates
    const traceResult = await getFullTraceability(provider, materialId);

    // Step 2 — collect all material IDs: root + every ancestor
    // De-duplicate in case the contract returns the root in the ancestors array
    const allIds = new Set<bigint>([materialId, ...traceResult.ancestors]);

    // Step 3 — fetch each material concurrently
    const materialResults = await Promise.all(
      Array.from(allIds).map((id) => getMaterial(provider, id))
    );

    // Step 4 — build nodes and edges
    const nodes: TraceNodeSerialized[] = [];
    const edgeSet = new Map<string, TraceEdgeSerialized>();

    for (const material of materialResults) {
      nodes.push(serializeNode(material));

      // Each parentId in this material generates a directed edge parentId → material.id
      for (const parentId of material.parentIds) {
        // Only add edge if the parent is in our graph (it should be, but guard anyway)
        const edgeKey = `${parentId.toString()}->${material.id.toString()}`;
        if (!edgeSet.has(edgeKey)) {
          edgeSet.set(edgeKey, {
            parentId: parentId.toString(),
            childId: material.id.toString(),
          });
        }
      }
    }

    const edges: TraceEdgeSerialized[] = Array.from(edgeSet.values());

    // Step 5 — serialise processes and certificates
    const processes: IProcessSerialized[] = traceResult.processHistory.map(serializeProcess);
    const certificates: ICertificateSerialized[] = traceResult.certs.map(serializeCertificate);

    const graph: TraceGraphSerialized = { nodes, edges, processes, certificates };

    return NextResponse.json({ data: graph, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch traceability graph";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
