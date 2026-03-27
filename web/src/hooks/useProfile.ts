"use client";

/**
 * web/src/hooks/useProfile.ts
 *
 * Fetches the actor profile and material portfolio for a given address from
 * the /api/profile?address={address} route.
 *
 * Signature:
 *   useProfile(address: string | null): UseProfileResult
 *
 * Returns: { data: ProfileResponse | null; loading: boolean; error: string | null }
 *
 * Rules:
 *   - Does NOT use useContract — reads via the API route, not direct wallet interaction.
 *   - Fetches only when address is non-null.
 *   - Cancels in-flight requests on address change or component unmount.
 */

import { useState, useEffect } from "react";
import type { UseProfileResult, ProfileResponse } from "@/types";

export function useProfile(address: string | null): UseProfileResult {
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (address === null) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const encodedAddress = encodeURIComponent(address);

    async function fetchProfile(): Promise<void> {
      setLoading(true);
      setError(null);
      setData(null);

      try {
        const res = await fetch(
          `/api/profile?address=${encodedAddress}`,
          { signal: controller.signal }
        );

        const json = (await res.json()) as
          | { data: ProfileResponse; error: null }
          | { data: null; error: string };

        if (json.error) {
          throw new Error(json.error);
        }

        if (json.data) {
          setData(json.data);
        } else {
          setData(null);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch profile"
        );
      } finally {
        setLoading(false);
      }
    }

    void fetchProfile();

    return () => {
      controller.abort();
    };
  }, [address]);

  return { data, loading, error };
}
