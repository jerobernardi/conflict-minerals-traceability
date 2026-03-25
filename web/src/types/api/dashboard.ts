/**
 * web/src/types/api/dashboard.ts
 *
 * Response types for the GET /api/dashboard/stats endpoint.
 * Re-exported from "@/types" via index.ts.
 *
 * Must NOT import from "@/types" to avoid circular dependency.
 */

/** Aggregated count statistics shown on the dashboard. */
export interface DashboardStats {
  materialsCreated: number;
  materialsReceived: number;
  transfersPending: number;
  certificatesIssued: number;
  activeMaterials: number;
}

/** Discriminated type for recent activity feed entries. */
export type ActivityItemType =
  | "material_created"
  | "transfer_received"
  | "certificate_issued"
  | "transfer_sent";

/** A single entry in the recent activity feed. */
export interface ActivityItem {
  type: ActivityItemType;
  /** Human-readable description, e.g. "Cobalt batch #42 created". */
  label: string;
  /** ISO 8601 UTC string — JSON-serialized Date from the server. */
  timestamp: string;
  /** On-chain material ID; omitted for non-material activities. */
  materialId?: number;
}

/** Full response shape for GET /api/dashboard/stats. */
export interface DashboardStatsResponse {
  stats: DashboardStats;
  recentActivity: ActivityItem[];
}
