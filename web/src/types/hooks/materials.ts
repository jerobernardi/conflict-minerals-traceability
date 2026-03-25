/**
 * web/src/types/hooks/materials.ts
 *
 * Return type interface for the useMaterials() hook.
 * Re-exported from "@/types" via index.ts.
 *
 * Note: imports from "@/types" are type-only (erased at compile time).
 * TypeScript handles the circular re-export chain gracefully for pure types.
 */

import type { IMongoMaterial } from "@/types";

/**
 * Return type of the useMaterials() hook.
 */
export interface UseMaterialsResult {
  /** List of materials fetched from /api/materials */
  materials: IMongoMaterial[];
  /** True while the fetch is in flight */
  isLoading: boolean;
  /** Human-readable error message if the fetch failed — null otherwise */
  error: string | null;
  /** Call to re-trigger the fetch (e.g. after a successful create) */
  refresh: () => void;
}
