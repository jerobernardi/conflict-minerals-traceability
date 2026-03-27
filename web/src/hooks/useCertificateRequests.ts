"use client";

/**
 * web/src/hooks/useCertificateRequests.ts
 *
 * Fetches certificate request documents from /api/certificate-requests.
 *
 * Behaviour varies by role:
 * - Certifier (role === 6): fetches all pending requests (status=0)
 * - Other roles: fetches own requests by requester address
 *
 * Returns UseCertificateRequestsResult from @/types.
 */

import { useState, useEffect, useCallback } from "react";
import type { IMongoCertificateRequest, UseCertificateRequestsResult } from "@/types";

export function useCertificateRequests(
  address: string | undefined,
  role: number | undefined
): UseCertificateRequestsResult {
  const [requests, setRequests] = useState<IMongoCertificateRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trigger, setTrigger] = useState(0);

  useEffect(() => {
    if (!address) {
      setRequests([]);
      return;
    }

    const controller = new AbortController();

    async function fetchRequests() {
      setIsLoading(true);
      setError(null);
      try {
        // ActorRole.Certifier = 6 — fetch all pending requests
        // Other roles — fetch own requests by requester address
        const url =
          role === 6 // ActorRole.Certifier = 6
            ? "/api/certificate-requests?status=0"
            : `/api/certificate-requests?requester=${encodeURIComponent(address!)}`;

        const res = await fetch(url, { signal: controller.signal });

        const json = (await res.json()) as
          | { data: IMongoCertificateRequest[]; error: null }
          | { data: null; error: string };

        if (json.error) {
          throw new Error(json.error);
        }
        setRequests(json.data ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch certificate requests"
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchRequests();

    return () => {
      controller.abort();
    };
  }, [address, role, trigger]);

  const refetch = useCallback(() => {
    setTrigger((t) => t + 1);
  }, []);

  return { requests, isLoading, error, refetch };
}
