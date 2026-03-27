"use client";

/**
 * web/src/hooks/useMaterials.ts
 *
 * Fetches material documents from /api/materials for the given address.
 * Handles loading, error, and refresh states.
 *
 * Usage:
 *   const { materials, isLoading, error, refresh } = useMaterials(address);
 *
 * When address is omitted, fetches all indexed materials (no owner filter).
 * Components never call the MongoDB API directly — this hook is the boundary.
 */

import { useState, useEffect, useCallback } from "react";
import type { IMongoMaterial, UseMaterialsResult } from "@/types";

export function useMaterials(address?: string): UseMaterialsResult {
  const [materials, setMaterials] = useState<IMongoMaterial[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trigger, setTrigger] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchMaterials() {
      setIsLoading(true);
      setError(null);
      try {
        // Sync on-chain events into MongoDB before reading, so UI always
        // reflects current chain state without a manual trigger.
        await fetch("/api/sync");

        const url = address
          ? `/api/materials?owner=${encodeURIComponent(address)}`
          : "/api/materials";

        const res = await fetch(url, { signal: controller.signal });
        const json = (await res.json()) as
          | { data: IMongoMaterial[]; error: null }
          | { data: null; error: string };

        if (json.error) {
          throw new Error(json.error);
        }
        if (json.data) {
          setMaterials(json.data);
        } else {
          setMaterials([]);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch materials"
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchMaterials();

    return () => {
      controller.abort();
    };
  }, [address, trigger]);

  const refresh = useCallback(() => {
    setTrigger((t) => t + 1);
  }, []);

  return { materials, isLoading, error, refresh };
}
