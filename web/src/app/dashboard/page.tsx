"use client";

/**
 * web/src/app/dashboard/page.tsx
 *
 * Role-aware dashboard showing per-actor statistics, recent activity, and
 * quick-action shortcuts.
 *
 * Render states (in order of precedence):
 *   1. Not connected          → ConnectWallet prompt
 *   2. Role loading           → skeleton grid
 *   3. Actor not registered   → registration prompt
 *   4. Connected + registered → full dashboard
 *
 * Stats cards and fetch role parameter:
 *   isAdmin=true overrides role with sentinel value 8 for both the API call
 *   and the card selection logic. All role logic is data-driven (ROLE_STATS
 *   constant) — no inline conditionals per spec.
 *
 * ActorRole numeric literals used in ROLE_STATS per DECISION 7:
 *   1=Extractor, 2=Smelter, 3=Manufacturer, 4=OEM,
 *   6=Certifier, 7=Auditor, 8=Admin sentinel
 */

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Package,
  ArrowLeftRight,
  Award,
  Layers,
  UserX,
  Bell,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorAlert } from "@/components/shared/ErrorAlert";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ActorRoleLabel,
  type DashboardStats,
  type DashboardStatsApiResponse,
  type ActivityItem,
} from "@/types";

// =============================================================================
// Role → stats card configuration
// Numeric literals per DECISION 7:
//   1=Extractor, 2=Smelter, 3=Manufacturer, 4=OEM,
//   6=Certifier, 7=Auditor, 8=Admin sentinel
// =============================================================================

interface StatCardDef {
  label: string;
  key: keyof DashboardStats;
  icon: LucideIcon;
}

const ROLE_STATS: Record<number, StatCardDef[]> = {
  1: [
    { label: "Materials Created", key: "materialsCreated", icon: Package },
    { label: "Pending Transfers", key: "transfersPending", icon: ArrowLeftRight },
    { label: "Active Materials", key: "activeMaterials", icon: Layers },
  ],
  2: [
    { label: "Materials Received", key: "materialsReceived", icon: Package },
    { label: "Pending Transfers", key: "transfersPending", icon: ArrowLeftRight },
    { label: "Active Materials", key: "activeMaterials", icon: Layers },
  ],
  3: [
    { label: "Materials Received", key: "materialsReceived", icon: Package },
    { label: "Pending Transfers", key: "transfersPending", icon: ArrowLeftRight },
    { label: "Active Materials", key: "activeMaterials", icon: Layers },
  ],
  4: [
    { label: "Materials Received", key: "materialsReceived", icon: Package },
    { label: "Active Materials", key: "activeMaterials", icon: Layers },
  ],
  6: [
    { label: "Certificates Issued", key: "certificatesIssued", icon: Award },
    { label: "Materials Received", key: "materialsReceived", icon: Package },
  ],
  7: [
    { label: "Total Materials", key: "materialsCreated", icon: Package },
  ],
  8: [
    { label: "Total Materials", key: "materialsCreated", icon: Package },
    { label: "Transfers Accepted", key: "materialsReceived", icon: ArrowLeftRight },
    { label: "Pending Transfers", key: "transfersPending", icon: Layers },
    { label: "Certificates Issued", key: "certificatesIssued", icon: Award },
    { label: "Active Materials", key: "activeMaterials", icon: Layers },
  ],
};

// =============================================================================
// Loading skeleton — shown while useActorRole is in flight
// =============================================================================

function DashboardSkeleton() {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

// =============================================================================
// Not-registered prompt
// =============================================================================

function NotRegisteredPrompt() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 flex flex-col items-center gap-6 text-center shadow-md">
        <UserX className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">Not registered</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You need to register as an actor to access the dashboard.
          </p>
        </div>
        <Link
          href="/profile"
          className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          Complete registration
        </Link>
      </Card>
    </div>
  );
}

// =============================================================================
// Dashboard content — rendered when actor is known
// =============================================================================

interface DashboardContentProps {
  address: string;
  role: number;
  isAdmin: boolean;
  roleName: string;
}

function DashboardContent({
  address,
  role,
  isAdmin,
  roleName,
}: DashboardContentProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Effective role: admin sentinel overrides registered role
  const effectiveRole = isAdmin ? 8 : role;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchStats() {
      setIsLoadingStats(true);
      setStatsError(null);
      try {
        await fetch("/api/sync");

        const res = await fetch(
          `/api/dashboard/stats?address=${address}&role=${effectiveRole}`,
          { signal: controller.signal }
        );
        const json = (await res.json()) as DashboardStatsApiResponse;
        if (json.error) throw new Error(json.error);
        if (json.data) {
          setStats(json.data.stats);
          setActivity(json.data.recentActivity);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setStatsError(
          err instanceof Error ? err.message : "Failed to load stats"
        );
      } finally {
        setIsLoadingStats(false);
      }
    }

    void fetchStats();
    return () => controller.abort();
  }, [address, effectiveRole]);

  const cardDefs = ROLE_STATS[effectiveRole] ?? [];

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back — ${roleName}`}
      />

      {statsError && (
        <ErrorAlert
          title="Failed to load statistics"
          message={statsError}
          onRetry={() => {
            setStatsError(null);
            setStats(null);
            setActivity([]);
            setIsLoadingStats(true);
          }}
        />
      )}

      {/* Pending transfers alert */}
      {!isLoadingStats && stats && stats.transfersPending > 0 && (
        <Link
          href="/transfers"
          className="flex items-center gap-3 rounded-lg border border-yellow-400 bg-yellow-50 px-4 py-3 text-sm text-yellow-900 transition-colors hover:bg-yellow-100 dark:border-yellow-600 dark:bg-yellow-950 dark:text-yellow-200 dark:hover:bg-yellow-900"
        >
          <Bell className="h-4 w-4 shrink-0 text-yellow-600 dark:text-yellow-400" aria-hidden="true" />
          <span>
            You have{" "}
            <strong>{stats.transfersPending}</strong>{" "}
            pending transfer{stats.transfersPending === 1 ? "" : "s"} waiting for your review.
          </span>
          <span className="ml-auto text-xs font-medium underline underline-offset-2">
            Review now →
          </span>
        </Link>
      )}

      {/* Stats grid */}
      {cardDefs.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cardDefs.map((def) => (
            <StatsCard
              key={def.key}
              label={def.label}
              value={stats?.[def.key]}
              icon={def.icon}
              isLoading={isLoadingStats}
            />
          ))}
        </div>
      )}

      {/* Activity + quick actions row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityFeed items={activity} isLoading={isLoadingStats} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <QuickActions role={effectiveRole} isAdmin={isAdmin} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// Page export
// =============================================================================

export default function DashboardPage() {
  const { address, isConnected } = useWallet();
  const { actor, role, isAdmin, isLoading: roleLoading } = useActorRole();

  if (!isConnected) {
    return <ConnectWallet />;
  }

  if (roleLoading) {
    return <DashboardSkeleton />;
  }

  if (!actor && !isAdmin) {
    return <NotRegisteredPrompt />;
  }

  // ActorRoleLabel uses const enum keys — inlined by TypeScript at build time.
  // At runtime `role` is a plain number; the Record lookup resolves correctly.
  const roleName = ActorRoleLabel[role] ?? "Unknown";

  return (
    <DashboardContent
      address={address ?? ""}
      role={role}
      isAdmin={isAdmin}
      roleName={roleName}
    />
  );
}
