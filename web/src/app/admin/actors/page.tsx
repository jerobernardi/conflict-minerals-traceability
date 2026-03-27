"use client";

/**
 * web/src/app/admin/actors/page.tsx
 *
 * Admin-only page for reviewing and managing actor registrations.
 *
 * Guard logic:
 *   - RoleGuard with requiresAuth handles unauthenticated wallets.
 *   - An explicit isAdmin check renders an access-denied message for
 *     connected non-admin wallets (RoleGuard cannot express "admin only"
 *     via allowedRoles because its empty-array shortcut passes everyone).
 *
 * Data flow:
 *   1. Fetch actors from /api/actors on mount.
 *   2. Admin calls approveActor / rejectActor / deactivateActor on-chain.
 *   3. After each on-chain action, trigger /api/sync then re-fetch actors.
 */

import { useState, useEffect, useCallback } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RoleGuard } from "@/components/shared/RoleGuard";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorAlert } from "@/components/shared/ErrorAlert";
import { AdminStats } from "@/components/admin/AdminStats";
import { ActorTable, ActorTableSkeleton } from "@/components/admin/ActorTable";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import {
  approveActor,
  rejectActor,
  deactivateActor,
} from "@/lib/contract";
import type { IMongoActor, ActorsApiResponse, AdminStatsProps } from "@/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Parses a user-visible error message from any thrown value.
 * Handles ethers v6 rejection objects and plain Error instances.
 */
// Maps ethers v6 custom error selectors (first 4 bytes of keccak256) to human-readable messages.
// Selector computed with: cast keccak "ErrorName(types)" | cut -c1-10
const CUSTOM_ERROR_MESSAGES: Record<string, string> = {
  "0x97659547": "Actor is not in Pending status — may already be approved or rejected",
  "0x8d202074": "Actor is already registered",
  "0x319d7ac3": "Actor not found",
  "0xf4c463e9": "Actor is not active",
  "0x4a0bfec1": "Not authorized to perform this action",
  "0x33c4a982": "Insufficient role for this action",
};

function parseError(err: unknown): string {
  if (err instanceof Error) {
    // ethers v6 CALL_EXCEPTION carries the raw revert data in err.data
    const data: string | undefined = (err as { data?: string }).data;
    if (data && data.length >= 10) {
      const selector = data.slice(0, 10).toLowerCase();
      const known = CUSTOM_ERROR_MESSAGES[selector];
      if (known) return known;
    }
    const match = err.message.match(/reason="([^"]+)"/);
    if (match?.[1]) return match[1];
    return err.message;
  }
  return "An unexpected error occurred";
}

/**
 * Computes stats from the actor list.
 * actor.status numeric literals per DECISION 7:
 *   0 = ActorStatus.Pending
 *   1 = ActorStatus.Approved
 *   2 = ActorStatus.Rejected
 *   3 = ActorStatus.Canceled
 */
function computeStats(actors: IMongoActor[]): AdminStatsProps {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let canceled = 0;

  for (const a of actors) {
    const s = a.status ?? 0;
    if (s === 1) approved++;
    else if (s === 2) rejected++;
    else if (s === 3) canceled++;
    else pending++;
  }

  return { total: actors.length, pending, approved, rejected, canceled };
}

// ---------------------------------------------------------------------------
// Access denied card (shown to connected but non-admin wallets)
// ---------------------------------------------------------------------------

function AccessDenied() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 flex flex-col items-center gap-6 text-center shadow-md">
        <ShieldAlert className="h-12 w-12 text-destructive" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">Access Restricted</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            This page is only accessible to platform administrators.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          Back to Dashboard
        </Link>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Refresh button
// ---------------------------------------------------------------------------

interface RefreshButtonProps {
  onRefresh: () => Promise<void>;
  isSyncing: boolean;
}

function RefreshButton({ onRefresh, isSyncing }: RefreshButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void onRefresh()}
      disabled={isSyncing}
    >
      <RefreshCw
        className={`mr-2 h-4 w-4 ${isSyncing ? "animate-spin" : ""}`}
        aria-hidden="true"
      />
      {isSyncing ? "Syncing…" : "Refresh"}
    </Button>
  );
}

// ---------------------------------------------------------------------------
// Inner page — rendered only when isAdmin is confirmed
// ---------------------------------------------------------------------------

function AdminActorsContent() {
  const { signer } = useWallet();

  const [actors, setActors] = useState<IMongoActor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingAddress, setProcessingAddress] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // -------------------------------------------------------------------------
  // Fetch actors from MongoDB via /api/actors
  // -------------------------------------------------------------------------

  const fetchActors = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/actors");
      const json = (await res.json()) as ActorsApiResponse;
      if (json.error) throw new Error(json.error);
      setActors(json.data ?? []);
    } catch (err) {
      setError(parseError(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchActors();
  }, [fetchActors]);

  // -------------------------------------------------------------------------
  // Sync + re-fetch helper
  // -------------------------------------------------------------------------

  const syncAndRefresh = useCallback(async () => {
    setIsSyncing(true);
    try {
      await fetch("/api/sync");
    } catch {
      // Sync errors are non-fatal — re-fetch whatever is already in DB
    } finally {
      setIsSyncing(false);
    }
    await fetchActors();
  }, [fetchActors]);

  // -------------------------------------------------------------------------
  // Action handlers
  // -------------------------------------------------------------------------

  const handleApprove = useCallback(
    async (address: string) => {
      if (!signer) {
        toast.error("Wallet not connected");
        return;
      }
      setProcessingAddress(address);
      try {
        await approveActor(signer, address);
        toast.success("Actor approved");
        await syncAndRefresh();
      } catch (err) {
        toast.error(parseError(err));
      } finally {
        setProcessingAddress(null);
      }
    },
    [signer, syncAndRefresh]
  );

  const handleReject = useCallback(
    async (address: string) => {
      if (!signer) {
        toast.error("Wallet not connected");
        return;
      }
      setProcessingAddress(address);
      try {
        await rejectActor(signer, address);
        toast.success("Actor rejected");
        await syncAndRefresh();
      } catch (err) {
        toast.error(parseError(err));
      } finally {
        setProcessingAddress(null);
      }
    },
    [signer, syncAndRefresh]
  );

  const handleDeactivate = useCallback(
    async (address: string) => {
      if (!signer) {
        toast.error("Wallet not connected");
        return;
      }
      setProcessingAddress(address);
      try {
        await deactivateActor(signer, address);
        toast.success("Actor deactivated");
        await syncAndRefresh();
      } catch (err) {
        toast.error(parseError(err));
      } finally {
        setProcessingAddress(null);
      }
    },
    [signer, syncAndRefresh]
  );

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  const stats = computeStats(actors);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <PageHeader
        title="Actor Management"
        description="Review and manage actor registrations across the supply chain."
        action={
          <RefreshButton onRefresh={syncAndRefresh} isSyncing={isSyncing} />
        }
      />

      {error && !isLoading && (
        <div className="mb-6">
          <ErrorAlert
            title="Failed to load actors"
            message={error}
            onRetry={() => void fetchActors()}
          />
        </div>
      )}

      <AdminStats {...stats} />

      {isLoading ? (
        <ActorTableSkeleton />
      ) : (
        <ActorTable
          actors={actors}
          onApprove={handleApprove}
          onReject={handleReject}
          onDeactivate={handleDeactivate}
          processingAddress={processingAddress}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Role-loading skeleton — shown while useActorRole is in flight
// ---------------------------------------------------------------------------

function RoleLoadingSkeleton() {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mt-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-lg mt-4" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page export
// ---------------------------------------------------------------------------

export default function AdminActorsPage() {
  const { isAdmin, isLoading: roleLoading } = useActorRole();

  // Show skeleton while role is loading to avoid flash of wrong content
  if (roleLoading) {
    return <RoleLoadingSkeleton />;
  }

  // Non-admin connected wallets see access denied inside the auth guard
  return (
    <RoleGuard allowedRoles={[]} requiresAuth>
      {isAdmin ? <AdminActorsContent /> : <AccessDenied />}
    </RoleGuard>
  );
}
