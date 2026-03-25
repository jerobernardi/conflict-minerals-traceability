"use client";

/**
 * web/src/components/materials/MaterialList.tsx
 *
 * Responsive grid of MaterialCard components.
 * Shows loading skeletons while isLoading is true.
 * Shows empty state when the materials array is empty and not loading.
 */

import { Package } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { MaterialCard } from "./MaterialCard";
import type { MaterialListProps } from "@/types";

// ---------------------------------------------------------------------------
// Skeleton card — mirrors MaterialCard dimensions
// ---------------------------------------------------------------------------

function MaterialCardSkeleton() {
  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <Skeleton className="h-3.5 w-40" />
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-3.5 w-36" />
      <Skeleton className="h-3.5 w-28" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

function EmptyState() {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-16 text-center gap-4">
      <Package className="h-12 w-12 text-muted-foreground/40" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">
          No materials found
        </p>
        <p className="text-xs text-muted-foreground/70">
          Materials you create will appear here once indexed.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MaterialList({ materials, isLoading }: MaterialListProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {isLoading ? (
        Array.from({ length: 6 }).map((_, i) => (
          <MaterialCardSkeleton key={i} />
        ))
      ) : materials.length === 0 ? (
        <EmptyState />
      ) : (
        materials.map((material) => (
          <MaterialCard key={material.id} material={material} />
        ))
      )}
    </div>
  );
}
