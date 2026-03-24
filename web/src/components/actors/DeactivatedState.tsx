"use client";

/**
 * web/src/components/actors/DeactivatedState.tsx
 *
 * Shown when the connected actor's account has been canceled (deactivated)
 * by the platform administrator. This is a read-only state — no action
 * buttons are rendered because the actor cannot take any further steps on
 * the platform until an administrator re-activates their account.
 *
 * Corresponds to STATE 7 in the page.tsx state machine:
 *   actor.status === 3  →  ActorStatus.Canceled
 */

import { ShieldOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Renders the deactivated account screen.
 * Props shape: DeactivatedStateProps (web/src/types/components/registration.ts)
 * — currently empty; no props accepted.
 */
export function DeactivatedState() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardContent className="flex flex-col items-center gap-6 pt-8 pb-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <ShieldOff
              className="h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight">
              Account Deactivated
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your account has been deactivated by the platform administrator.
            </p>
          </div>

          <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
            If you believe this is an error, please contact the platform
            administrator.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
