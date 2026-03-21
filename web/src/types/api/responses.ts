/**
 * web/src/types/api/responses.ts
 *
 * Generic ApiResponse discriminated union and concrete response aliases
 * for all Next.js API route handlers.
 *
 * Re-exported from "@/types" (index.ts).
 *
 * IMPORTANT: This file must NOT import from "@/types" or "@/types/index" to
 * avoid a circular dependency (index.ts re-exports this file).
 * Concrete aliases that reference Mongo types are kept in index.ts, not here.
 */

/**
 * Generic discriminated union for all API route responses.
 * On success: data is populated, error is null.
 * On failure: data is null, error is a human-readable message string.
 */
export type ApiResponse<T> =
  | { data: T; error: null }
  | { data: null; error: string };
