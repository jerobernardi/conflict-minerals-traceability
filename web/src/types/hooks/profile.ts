/**
 * web/src/types/hooks/profile.ts
 *
 * Return type interface for the useProfile() hook.
 * Re-exported from "@/types" via index.ts.
 */

import type { ProfileResponse } from "@/types";

/**
 * Return type of the useProfile(address) hook.
 */
export interface UseProfileResult {
  /** Populated once the /api/profile fetch resolves successfully — null otherwise */
  data: ProfileResponse | null;
  /** True while the fetch is in flight */
  loading: boolean;
  /** Human-readable error message if the fetch failed — null otherwise */
  error: string | null;
}
