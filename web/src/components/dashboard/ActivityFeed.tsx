"use client";

/**
 * web/src/components/dashboard/ActivityFeed.tsx
 *
 * Scrollable list of the last 10 activity events for the current actor.
 * Each item shows an icon by activity type, a label, and a relative timestamp.
 * Loading → 3 skeleton rows. Empty → muted "No recent activity" message.
 */

import {
  Package,
  ArrowLeftRight,
  Award,
  Send,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { ActivityFeedProps, ActivityItemType } from "@/types";

/** Returns a relative time string from an ISO 8601 timestamp. */
function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diffMs / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  if (m > 0) return `${m}m ago`;
  return "just now";
}

/** Icon component mapped per activity type. */
function ActivityIcon({ type }: { type: ActivityItemType }) {
  const cls = "h-4 w-4 shrink-0";
  switch (type) {
    case "material_created":
      return <Package className={`${cls} text-blue-500`} aria-hidden="true" />;
    case "transfer_received":
      return (
        <ArrowLeftRight
          className={`${cls} text-green-500`}
          aria-hidden="true"
        />
      );
    case "transfer_sent":
      return <Send className={`${cls} text-orange-500`} aria-hidden="true" />;
    case "certificate_issued":
      return <Award className={`${cls} text-purple-500`} aria-hidden="true" />;
  }
}

export function ActivityFeed({ items, isLoading }: ActivityFeedProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-4 w-4 rounded" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        No recent activity
      </p>
    );
  }

  return (
    <ul className="max-h-72 overflow-y-auto space-y-3 pr-1">
      {items.map((item, i) => (
        <li key={i} className="flex items-center gap-3 text-sm">
          <ActivityIcon type={item.type} />
          <span className="flex-1 truncate">{item.label}</span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {formatRelativeTime(item.timestamp)}
          </span>
        </li>
      ))}
    </ul>
  );
}
