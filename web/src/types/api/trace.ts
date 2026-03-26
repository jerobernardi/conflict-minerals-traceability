/**
 * web/src/types/api/trace.ts
 *
 * Wire-format types for GET /api/trace/[materialId].
 *
 * The blockchain returns BigInt values which cannot be serialised to JSON
 * natively. The API route converts every bigint to its decimal string
 * representation before writing the response body. The useTraceability hook
 * parses these strings back to bigint before handing data to components.
 *
 * Re-exported from "@/types" via index.ts.
 *
 * IMPORTANT: Do NOT import from "@/types" here — this file is re-exported by
 * index.ts and a circular import would cause a module resolution error.
 * Enum fields use `number` (the underlying wire type) to avoid pulling in the
 * const enum declarations from index.ts. Callers cast to the appropriate enum
 * after deserialisation.
 */

/**
 * Wire-format node — bigint fields serialised to decimal strings.
 * status is the uint8 ordinal of MaterialStatus.
 */
export interface TraceNodeSerialized {
  materialId: string;
  mineralType: string;
  origin: string;
  /** Plain number — display-only, precision loss from bigint is acceptable */
  quantity: number;
  unit: string;
  /** uint8 ordinal of MaterialStatus */
  status: number;
  creator: string;
}

/**
 * Wire-format edge — bigint IDs serialised to decimal strings.
 */
export interface TraceEdgeSerialized {
  parentId: string;
  childId: string;
}

/**
 * Wire-format IProcess — bigint fields serialised to decimal strings.
 */
export interface IProcessSerialized {
  id: string;
  materialId: string;
  processType: string;
  plant: string;
  plantLocation: string;
  /** uint256 Unix timestamp as decimal string */
  timestamp: string;
  inputQuantity: string;
  outputQuantity: string;
  metadata: string;
}

/**
 * Wire-format ICertificate — bigint fields serialised to decimal strings.
 */
export interface ICertificateSerialized {
  id: string;
  materialId: string;
  /** uint8 ordinal of CertificateType */
  certificateType: number;
  issuer: string;
  issuerAddress: string;
  documentHash: string;
  issuedDate: string;
  expiryDate: string;
  /** uint8 ordinal of CertificateStatus */
  status: number;
  ipfsCID: string;
}

/**
 * Wire-format TraceGraph — the exact JSON shape returned by the API route.
 * useTraceability() deserialises this back to TraceGraph (with bigint fields).
 */
export interface TraceGraphSerialized {
  nodes: TraceNodeSerialized[];
  edges: TraceEdgeSerialized[];
  processes: IProcessSerialized[];
  certificates: ICertificateSerialized[];
}
