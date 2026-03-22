"use client";

/**
 * web/src/components/shared/ErrorAlert.tsx
 *
 * Reusable error display component.
 * Wraps Shadcn Alert with the destructive variant.
 * Renders an optional retry button when onRetry is provided.
 */

import { AlertCircle, RefreshCw } from "lucide-react";
import { Alert, AlertTitle, AlertDescription, AlertAction } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface ErrorAlertProps {
  /** Optional heading for the error. Defaults to "Something went wrong". */
  title?: string;
  /** The error message body (required). */
  message: string;
  /** When provided, a "Try again" button is rendered that calls this function. */
  onRetry?: () => void;
}

export function ErrorAlert({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorAlertProps) {
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            <RefreshCw className="mr-2 h-3 w-3" />
            Try again
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}
