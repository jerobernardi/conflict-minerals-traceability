"use client";

/**
 * web/src/components/materials/ProcessTimeline.tsx
 *
 * Vertical timeline of industrial process steps recorded for a material.
 * Rendered as a left-border accent line (pure Tailwind — no external library).
 *
 * ProcessType mapping (stored as strings in the on-chain IProcess struct):
 *   The contract stores processType as a string (e.g. "Extraction"), so we
 *   display it directly rather than mapping from a numeric enum.
 *
 * IMongoProcess.inputQuantity and outputQuantity are decimal strings.
 */

import { ClipboardList } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProcessTimelineProps, ProcessTimelineItemProps } from "@/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(timestamp: string): string {
  const ts = Number(timestamp);
  if (isNaN(ts) || ts === 0) return "—";
  return new Date(ts * 1000).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function truncateAddress(address: string): string {
  if (address.length <= 12) return address;
  return address.slice(0, 6) + "..." + address.slice(-4);
}

// ---------------------------------------------------------------------------
// Single timeline item
// ---------------------------------------------------------------------------

function ProcessTimelineItem({ process, isLast }: ProcessTimelineItemProps) {
  return (
    <div className="relative flex gap-4">
      {/* Left accent line */}
      <div className="flex flex-col items-center">
        {/* Circle marker */}
        <div className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-primary bg-background" />
        {/* Connector line — hidden on last item */}
        {!isLast && (
          <div className="mt-1 flex-1 w-0.5 bg-border" />
        )}
      </div>

      {/* Content */}
      <div className={`pb-6 ${isLast ? "pb-0" : ""} flex-1 min-w-0`}>
        {/* Process type + date */}
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className="text-sm font-semibold text-foreground">
            {process.processType}
          </span>
          <span className="text-xs text-muted-foreground shrink-0">
            {formatDate(process.timestamp)}
          </span>
        </div>

        {/* Plant location */}
        <p className="mt-0.5 text-xs text-muted-foreground truncate">
          {process.plantLocation
            ? process.plantLocation
            : truncateAddress(process.plant)}
        </p>

        {/* Quantity flow */}
        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-0.5 text-xs">
          <span>{process.inputQuantity} in</span>
          <span className="text-muted-foreground">→</span>
          <span>{process.outputQuantity} out</span>
        </div>

        {/* Metadata (if non-empty) */}
        {process.metadata && process.metadata !== "{}" && (
          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
            {process.metadata}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function ProcessTimelineSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex gap-4">
          <div className="flex flex-col items-center">
            <Skeleton className="mt-1 h-3 w-3 rounded-full" />
            {i < 2 && <Skeleton className="mt-1 w-0.5 flex-1 h-12" />}
          </div>
          <div className="pb-6 flex-1 space-y-1.5">
            <div className="flex justify-between">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-5 w-28 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

function EmptyProcesses() {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
      <ClipboardList
        className="h-10 w-10 text-muted-foreground/40"
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">
        No processes recorded yet
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProcessTimeline({ processes, isLoading }: ProcessTimelineProps) {
  if (isLoading) {
    return <ProcessTimelineSkeleton />;
  }

  if (processes.length === 0) {
    return <EmptyProcesses />;
  }

  return (
    <div>
      {processes.map((process, index) => (
        <ProcessTimelineItem
          key={process.id}
          process={process}
          isLast={index === processes.length - 1}
        />
      ))}
    </div>
  );
}
