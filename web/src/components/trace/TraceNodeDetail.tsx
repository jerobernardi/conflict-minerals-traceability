"use client";

/**
 * web/src/components/trace/TraceNodeDetail.tsx
 *
 * Side-panel detail view for a selected node in the traceability graph.
 *
 * Shows:
 *   - Material metadata: mineralType, origin, quantity, unit, status
 *   - Process timeline: ordered by timestamp, each entry shows processType,
 *     human-readable timestamp, and inputQuantity → outputQuantity
 *   - Certificate badges: green = Valid, red = Revoked, gray = Expired
 *
 * When materialId is null, renders a placeholder prompt.
 */

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { TraceNodeDetailProps, IProcess, ICertificate } from "@/types";
import {
  MaterialStatusLabel,
  CertificateTypeLabel,
  CertificateStatusLabel,
  CertificateStatus,
} from "@/types";

// =============================================================================
// Status colour helpers
// MaterialStatus numeric literals — DECISION 7.
// MaterialStatus.Created=0, InTransit=1, Processing=2, QualityCheck=3,
// Finished=4, Delivered=5
// =============================================================================

const STATUS_COLOR_CLASS: Record<number, string> = {
  0: "bg-gray-400 text-white",      // Created
  1: "bg-blue-500 text-white",      // InTransit
  2: "bg-yellow-500 text-white",    // Processing
  3: "bg-orange-500 text-white",    // QualityCheck
  4: "bg-green-500 text-white",     // Finished
  5: "bg-teal-500 text-white",      // Delivered
};

function formatTimestamp(ts: bigint): string {
  // Solidity timestamps are Unix seconds. JS Date expects milliseconds.
  return new Date(Number(ts) * 1000).toLocaleString();
}

// =============================================================================
// Sub-components
// =============================================================================

interface ProcessEntryProps {
  process: IProcess;
  isLast: boolean;
}

function ProcessEntry({ process, isLast }: ProcessEntryProps) {
  return (
    <div className="flex gap-3">
      {/* Timeline connector */}
      <div className="flex flex-col items-center">
        <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
        {!isLast && <div className="mt-1 w-px flex-1 bg-border" />}
      </div>

      {/* Content */}
      <div className="pb-4">
        <p className="text-sm font-medium text-foreground">{process.processType}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatTimestamp(process.timestamp)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {process.inputQuantity.toString()} → {process.outputQuantity.toString()} (input → output)
        </p>
        {process.plantLocation && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {process.plantLocation}
          </p>
        )}
      </div>
    </div>
  );
}

interface CertBadgeProps {
  cert: ICertificate;
}

function CertBadge({ cert }: CertBadgeProps) {
  // CertificateStatus numeric literals — DECISION 7.
  // CertificateStatus.Valid=0, Expired=1, Revoked=2
  const statusOrdinal = cert.status as number;

  let variant: "default" | "destructive" | "secondary" | "outline" =
    "default";
  let extraClass = "";

  if (statusOrdinal === (CertificateStatus.Valid as number)) {
    // Valid — green styling via a custom class on top of the default badge.
    extraClass = "bg-green-600 text-white hover:bg-green-600";
  } else if (statusOrdinal === (CertificateStatus.Revoked as number)) {
    variant = "destructive";
    // Strikethrough for revoked certificates.
    extraClass = "line-through";
  } else {
    // Expired
    variant = "secondary";
  }

  const label = CertificateTypeLabel[cert.certificateType];
  const statusLabel = CertificateStatusLabel[cert.status];

  return (
    <Badge
      variant={variant}
      className={extraClass}
      title={`${label} — ${statusLabel}`}
    >
      {label}
    </Badge>
  );
}

// =============================================================================
// Main component
// =============================================================================

export function TraceNodeDetail({ materialId, graph }: TraceNodeDetailProps) {
  if (materialId === null) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Select a node to view details
      </div>
    );
  }

  const node = graph.nodes.find((n) => n.materialId === materialId);

  if (!node) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Material not found in graph
      </div>
    );
  }

  // Processes for this node, ordered oldest-first by timestamp.
  const processes: IProcess[] = graph.processes
    .filter((p) => p.materialId === materialId)
    .sort((a, b) => {
      if (a.timestamp < b.timestamp) return -1;
      if (a.timestamp > b.timestamp) return 1;
      return 0;
    });

  // Certificates for this node.
  const certificates: ICertificate[] = graph.certificates.filter(
    (c) => c.materialId === materialId,
  );

  const statusOrdinal = node.status as number;
  const statusLabel = MaterialStatusLabel[node.status];
  const statusClass = STATUS_COLOR_CLASS[statusOrdinal] ?? "bg-muted text-muted-foreground";

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      {/* ── Material metadata ── */}
      <div>
        <h3 className="text-base font-semibold text-foreground">
          {node.mineralType}
        </h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{node.origin}</p>

        <div className="mt-2 flex items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${statusClass}`}>
            {statusLabel}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <span className="text-muted-foreground">Quantity</span>
          <span className="font-medium">
            {node.quantity} {node.unit}
          </span>
          <span className="text-muted-foreground">Material ID</span>
          <span className="truncate font-mono text-xs font-medium">
            #{materialId.toString()}
          </span>
          <span className="text-muted-foreground">Creator</span>
          <span className="truncate font-mono text-xs font-medium">
            {node.creator.slice(0, 6)}…{node.creator.slice(-4)}
          </span>
        </div>
      </div>

      <Separator />

      {/* ── Process timeline ── */}
      <div>
        <h4 className="mb-2 text-sm font-semibold text-foreground">
          Process History
          {processes.length > 0 && (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              ({processes.length})
            </span>
          )}
        </h4>

        {processes.length === 0 ? (
          <p className="text-xs text-muted-foreground">No processes recorded.</p>
        ) : (
          <div>
            {processes.map((proc, idx) => (
              <ProcessEntry
                key={proc.id.toString()}
                process={proc}
                isLast={idx === processes.length - 1}
              />
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* ── Certificates ── */}
      <div>
        <h4 className="mb-2 text-sm font-semibold text-foreground">
          Certificates
          {certificates.length > 0 && (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              ({certificates.length})
            </span>
          )}
        </h4>

        {certificates.length === 0 ? (
          <p className="text-xs text-muted-foreground">No certificates issued.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {certificates.map((cert) => (
              <CertBadge key={cert.id.toString()} cert={cert} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
