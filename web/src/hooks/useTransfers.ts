"use client";

/**
 * web/src/hooks/useTransfers.ts
 *
 * Fetches all transfer documents for a given address from /api/transfers,
 * then splits them client-side into incoming (to === address) and outgoing
 * (from === address) arrays.
 *
 * Usage:
 *   const { incoming, outgoing, isLoading, error, refetch } = useTransfers(address);
 *
 * When address is undefined the hook returns empty arrays and does not fetch.
 */

import { useState, useEffect, useCallback } from "react";
import type { IMongoTransfer, UseTransfersResult } from "@/types";

export function useTransfers(address: string | undefined): UseTransfersResult {
  const [allTransfers, setAllTransfers] = useState<IMongoTransfer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trigger, setTrigger] = useState(0);

  useEffect(() => {
    if (!address) {
      setAllTransfers([]);
      return;
    }

    const controller = new AbortController();

    async function fetchTransfers() {
      setIsLoading(true);
      setError(null);
      try {
        await fetch("/api/sync");

        const url = `/api/transfers?address=${encodeURIComponent(address!)}&role=all`;
        const res = await fetch(url, { signal: controller.signal });

        const json = (await res.json()) as
          | { data: IMongoTransfer[]; error: null }
          | { data: null; error: string };

        if (json.error) {
          throw new Error(json.error);
        }
        setAllTransfers(json.data ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch transfers"
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchTransfers();

    return () => {
      controller.abort();
    };
  }, [address, trigger]);

  const refetch = useCallback(() => {
    setTrigger((t) => t + 1);
  }, []);

  // Split client-side — the address comparison is case-insensitive to guard
  // against checksum differences between MetaMask and the contract.
  const normalizedAddress = address?.toLowerCase() ?? "";

  const incoming = allTransfers.filter(
    (t) => t.to.toLowerCase() === normalizedAddress
  );
  const outgoing = allTransfers.filter(
    (t) => t.from.toLowerCase() === normalizedAddress
  );

  return { incoming, outgoing, isLoading, error, refetch };
}
