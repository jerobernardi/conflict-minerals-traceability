"use client";

/**
 * web/src/components/actors/RejectedState.tsx
 *
 * Shown when the connected actor's registration was rejected (deactivated)
 * by the admin. Offers a path to submit a new registration request.
 */

import { XCircle } from "lucide-react";
import type { RejectedStateProps } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

export function RejectedState({ onRequestAgain }: RejectedStateProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md shadow-lg ring-destructive/30">
        <CardContent className="flex flex-col items-center gap-6 pt-8 pb-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <XCircle
              className="h-8 w-8 text-destructive"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight">
              Registration Rejected
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your registration was not approved by the admin.
            </p>
          </div>

          <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
            You may submit a new registration request with updated information.
          </p>

          <Button onClick={onRequestAgain} variant="default">
            Submit New Registration
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
