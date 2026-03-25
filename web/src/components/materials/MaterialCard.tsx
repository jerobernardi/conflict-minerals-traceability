"use client";

/**
 * web/src/components/materials/MaterialCard.tsx
 *
 * Compact card representing a single material in the list view.
 * Clicking navigates to /materials/[id].
 * Badge color reflects the on-chain MaterialStatus.
 *
 * MaterialStatus ordinals (DECISION 7 — numeric literals):
 *   0=Created, 1=InTransit, 2=Processing, 3=QualityCheck, 4=Finished, 5=Delivered
 */

import Link from "next/link";
import { Package, CalendarDays, MapPin, Hash, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { MaterialCardProps } from "@/types";

// ---------------------------------------------------------------------------
// Status badge helpers
// ---------------------------------------------------------------------------

/** Tailwind classes keyed by MaterialStatus numeric ordinal */
const STATUS_CLASSES: Record<number, string> = {
  0: "bg-blue-100 text-blue-700 border-blue-200",       // Created
  1: "bg-amber-100 text-amber-700 border-amber-200",    // InTransit
  2: "bg-orange-100 text-orange-700 border-orange-200", // Processing
  3: "bg-violet-100 text-violet-700 border-violet-200", // QualityCheck
  4: "bg-emerald-100 text-emerald-700 border-emerald-200", // Finished
  5: "bg-slate-100 text-slate-600 border-slate-200",    // Delivered
};

const STATUS_LABELS: Record<number, string> = {
  0: "Created",
  1: "In Transit",
  2: "Processing",
  3: "Quality Check",
  4: "Finished",
  5: "Delivered",
};

function StatusBadge({ status }: { status: number }) {
  const className = STATUS_CLASSES[status] ?? STATUS_CLASSES[0];
  const label = STATUS_LABELS[status] ?? "Unknown";
  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function truncateAddress(address: string): string {
  if (address.length <= 12) return address;
  return address.slice(0, 6) + "..." + address.slice(-4);
}

function formatDate(timestamp: string): string {
  const ts = Number(timestamp);
  if (isNaN(ts) || ts === 0) return "—";
  return new Date(ts * 1000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MaterialCard({ material }: MaterialCardProps) {
  const isDerived = material.parentIds.length > 0;

  return (
    <Link href={`/materials/${material.id}`} className="block group">
      <Card className="h-full transition-shadow hover:shadow-md group-hover:border-primary/40">
        <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
          <CardTitle className="text-sm font-semibold leading-tight line-clamp-1">
            {material.mineralType}
          </CardTitle>
          <StatusBadge status={material.status} />
        </CardHeader>

        <CardContent className="space-y-2 text-sm text-muted-foreground">
          {/* Origin or derived indicator */}
          <div className="flex items-center gap-1.5">
            {isDerived ? (
              <>
                <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Derived from {material.parentIds.length} material
                  {material.parentIds.length !== 1 ? "s" : ""}
                </span>
              </>
            ) : (
              <>
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{material.origin}</span>
              </>
            )}
          </div>

          {/* Quantity */}
          <div className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {material.quantity} {material.unit}
            </span>
          </div>

          {/* Creator */}
          <div className="flex items-center gap-1.5">
            <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono">{truncateAddress(material.creator)}</span>
          </div>

          {/* Date created */}
          <div className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{formatDate(material.dateCreated)}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
