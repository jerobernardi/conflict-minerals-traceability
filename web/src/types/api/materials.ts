/**
 * web/src/types/api/materials.ts
 *
 * API response types for the /api/materials route family.
 * Re-exported from "@/types" via index.ts.
 *
 * IMPORTANT: This file must NOT import from "@/types" or "@/types/index" to
 * avoid a circular dependency (index.ts re-exports this file).
 * Concrete aliases that reference IMongoMaterial are kept in index.ts.
 */

import type { ApiResponse } from "./responses";

/**
 * Minimal projection of a material document suitable for list views.
 * Avoids sending large arrays (certificateIds, processIds) when only the
 * list card fields are needed.
 */
export interface MaterialListItem {
  /** uint256 on-chain ID serialized as decimal string */
  id: string;
  /** Wallet address of the creating actor */
  creator: string;
  /** e.g. "Cobalt", "Coltan", "Tantalum", "Gold" */
  mineralType: string;
  /** Mine location or facility name */
  origin: string;
  /** uint256 quantity serialized as decimal string */
  quantity: string;
  /** e.g. "kg", "tons" */
  unit: string;
  /** Unix timestamp serialized as decimal string */
  dateCreated: string;
  /** MaterialStatus enum ordinal (0–5) */
  status: number;
  /** Source material IDs — empty for raw mineral batches */
  parentIds: string[];
  /** Block number of the creation event */
  blockNumber: number;
  /** Transaction hash of the creation event */
  transactionHash: string;
}

/**
 * Response shape for GET /api/materials (list endpoint).
 */
export type MaterialListApiResponse = ApiResponse<MaterialListItem[]>;
