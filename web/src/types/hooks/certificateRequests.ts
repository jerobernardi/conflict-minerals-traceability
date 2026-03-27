/**
 * web/src/types/hooks/certificateRequests.ts
 *
 * Return type interface for the useCertificateRequests() hook.
 * Re-exported from "@/types" via index.ts.
 */

import type { IMongoCertificateRequest } from "@/types";

/**
 * Return type of the useCertificateRequests() hook.
 * Fetches certificate requests from MongoDB via /api/certificate-requests.
 */
export interface UseCertificateRequestsResult {
  /** Certificate request documents matching the query */
  requests: IMongoCertificateRequest[];
  /** True while the /api/certificate-requests fetch is in flight */
  isLoading: boolean;
  /** Human-readable error message — null when no error */
  error: string | null;
  /** Re-triggers the fetch */
  refetch: () => void;
}
