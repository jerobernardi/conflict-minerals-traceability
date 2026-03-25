/**
 * web/src/types/components/dashboard.ts
 *
 * Prop interfaces for dashboard UI components.
 * Re-exported from "@/types" via index.ts.
 *
 * Imports from sibling api/ file directly to avoid circular dependency
 * (index.ts re-exports both this file and api/dashboard).
 */

import type { LucideIcon } from "lucide-react";
import type { ActivityItem } from "../api/dashboard";

/** Props for the StatsCard display component. */
export interface StatsCardProps {
  label: string;
  /** Numeric value to display. `undefined` renders "—" instead of 0. */
  value: number | undefined;
  icon: LucideIcon;
  isLoading: boolean;
}

/** Props for the recent activity scrollable list. */
export interface ActivityFeedProps {
  items: ActivityItem[];
  isLoading: boolean;
}

/** Props for the role-aware quick action buttons. */
export interface QuickActionsProps {
  /** ActorRole numeric value, or 8 for the admin sentinel. */
  role: number;
  isAdmin: boolean;
}
