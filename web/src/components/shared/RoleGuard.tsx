"use client";

/**
 * web/src/components/shared/RoleGuard.tsx
 *
 * Wrapper component that enforces role-based access control.
 * Wraps pages and page sections that require a connected wallet
 * and/or a specific actor role.
 */

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import type { RoleGuardProps } from "@/types";

function AccessDeniedCard() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 flex flex-col items-center gap-6 text-center shadow-md">
        <ShieldAlert className="h-12 w-12 text-destructive" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">Access Restricted</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Your role does not have permission to view this page.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground"
        >
          Back to Dashboard
        </Link>
      </Card>
    </div>
  );
}

function LoadingGuard() {
  return (
    <div className="space-y-4 p-8">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}

export function RoleGuard({
  allowedRoles,
  requiresAuth = true,
  fallback,
  children,
}: RoleGuardProps) {
  const { isConnected } = useWallet();
  const { role, isAdmin, isLoading } = useActorRole();

  // While the actor fetch is in-flight, show skeleton instead of
  // flashing the wrong state.
  if (isLoading) {
    return <LoadingGuard />;
  }

  // Wallet not connected and auth is required
  if (requiresAuth && !isConnected) {
    return fallback ? <>{fallback}</> : <ConnectWallet />;
  }

  // Role check: skip if allowedRoles is empty (any authenticated role passes)
  // Admins always pass the role check.
  if (allowedRoles.length > 0 && !isAdmin && !allowedRoles.includes(role)) {
    return fallback ? <>{fallback}</> : <AccessDeniedCard />;
  }

  return <>{children}</>;
}
