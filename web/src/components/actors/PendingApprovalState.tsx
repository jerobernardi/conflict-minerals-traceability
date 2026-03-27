"use client";

/**
 * web/src/components/actors/PendingApprovalState.tsx
 *
 * Shown while the connected actor's registration is awaiting admin review.
 * The actor is registered on-chain (isActive = false, first-time state).
 */

import { useState } from "react";
import { Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ActorRoleLabel } from "@/types";
import type { PendingApprovalProps } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

export function PendingApprovalState({
  actorName,
  role,
  onRefresh,
}: PendingApprovalProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function handleRefresh() {
    toast.info("Checking registration status…");
    setIsRefreshing(true);
    try {
      onRefresh();
    } finally {
      // Give the re-fetch a moment to begin before re-enabling the button
      setTimeout(() => setIsRefreshing(false), 1500);
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardContent className="flex flex-col items-center gap-6 pt-8 pb-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
            <Clock
              className="h-8 w-8 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight">
              Registration Pending
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your registration as{" "}
              <span className="font-medium text-foreground">
                {ActorRoleLabel[role]}
              </span>{" "}
              for{" "}
              <span className="font-medium text-foreground">{actorName}</span>{" "}
              is awaiting admin approval.
            </p>
          </div>

          <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
            This process is manual. The admin will review your registration and
            approve or reject it.
          </p>

          <Button
            variant="outline"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Checking...
              </>
            ) : (
              "Check Status"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
