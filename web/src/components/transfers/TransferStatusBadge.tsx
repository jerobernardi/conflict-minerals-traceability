"use client";

/**
 * web/src/components/transfers/TransferStatusBadge.tsx
 *
 * Maps a TransferStatus ordinal to a color-coded Shadcn Badge.
 *
 * DECISION 7: TransferStatus const enum is erased at compile time.
 * Use numeric literals in runtime comparisons:
 *   0 = Pending  → yellow (outline)
 *   1 = Accepted → green  (default, overridden via className)
 *   2 = Rejected → red    (destructive)
 */

import { Badge } from "@/components/ui/badge";
import type { TransferStatusBadgeProps } from "@/types";

const STATUS_LABEL: Record<number, string> = {
  0: "Pending",
  1: "Accepted",
  2: "Rejected",
};

export function TransferStatusBadge({ status }: TransferStatusBadgeProps) {
  const label = STATUS_LABEL[status] ?? "Unknown";

  if (status === 1) {
    // Accepted — green
    return (
      <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400">
        {label}
      </Badge>
    );
  }

  if (status === 2) {
    // Rejected — red
    return <Badge variant="destructive">{label}</Badge>;
  }

  // Pending (0) or unknown — yellow
  return (
    <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400">
      {label}
    </Badge>
  );
}
