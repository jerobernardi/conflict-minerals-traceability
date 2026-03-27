"use client";

/**
 * web/src/hooks/useActorRole.ts
 *
 * Fetches the current user's actor registration from the on-chain contract.
 * Used for route guarding and role-conditional UI rendering throughout the app.
 *
 * Behaviour:
 * - Returns { actor: null, role: ActorRole.None } when not connected.
 * - Returns { actor: null, role: ActorRole.None } when the address is not
 *   registered (contract reverts with ActorNotFound — treated as non-error).
 * - Returns the full IActor record when the address is registered.
 * - isAdmin is derived client-side from NEXT_PUBLIC_ADMIN_ADDRESS — no
 *   additional contract call is needed for admin detection.
 */

import { useState, useEffect } from "react";
import { useWallet } from "./useWallet";
import { getActor } from "@/lib/contract";
import type { IActor, UseActorRoleResult } from "@/types";
import { ActorRole } from "@/types";

export function useActorRole(): UseActorRoleResult {
  const { provider, address, isConnected } = useWallet();
  const [actor, setActor] = useState<IActor | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trigger, setTrigger] = useState(0);

  useEffect(() => {
    if (!isConnected || !provider || !address) {
      setActor(null);
      return;
    }

    // Admin address is not registered as an actor on-chain — skip the
    // contract call entirely to avoid a revert (0x319d7ac3 ActorNotFound).
    // isAdmin is derived client-side from NEXT_PUBLIC_ADMIN_ADDRESS below.
    const adminAddr = process.env.NEXT_PUBLIC_ADMIN_ADDRESS?.toLowerCase() ?? "";
    if (adminAddr && address.toLowerCase() === adminAddr) {
      setActor(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;

    async function fetchActor() {
      setIsLoading(true);
      setError(null);
      try {
        // provider and address are guaranteed non-null by the guard above,
        // but TypeScript requires the non-null assertions because the outer
        // scope type is `string | null` / `BrowserProvider | null`.
        const result = await getActor(provider!, address!);
        if (!cancelled) setActor(result);
      } catch (err) {
        if (!cancelled) {
          if (isNotRegisteredError(err)) {
            // Actor not yet registered — expected state, not an error
            setActor(null);
          } else {
            setError("Failed to fetch actor role");
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void fetchActor();

    return () => {
      cancelled = true;
    };
  }, [isConnected, provider, address, trigger]);

  const adminAddress =
    process.env.NEXT_PUBLIC_ADMIN_ADDRESS?.toLowerCase() ?? "";

  return {
    actor,
    role: actor?.role ?? ActorRole.None,
    isAdmin: Boolean(address && address.toLowerCase() === adminAddress),
    isLoading,
    error,
    refetch: () => setTrigger((t) => t + 1),
  };
}

/**
 * Detects the contract revert thrown when getActor() is called for an
 * address that has never registered. We treat this as "not registered"
 * (actor = null) rather than an error state.
 */
function isNotRegisteredError(err: unknown): boolean {
  if (err instanceof Error) {
    return (
      err.message.includes("ActorNotFound") ||
      err.message.includes("execution reverted")
    );
  }
  return false;
}
