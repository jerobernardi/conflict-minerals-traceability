"use client";

/**
 * web/src/components/shared/LoadingSpinner.tsx
 *
 * Reusable centered spinner component.
 * Uses Tailwind animate-spin. Accessible via optional aria-label.
 */

import { cn } from "@/lib/utils";

type SpinnerSize = "sm" | "md" | "lg";

interface LoadingSpinnerProps {
  size?: SpinnerSize;
  /** Accessible label for screen readers. Defaults to "Loading". */
  label?: string;
  className?: string;
}

const SIZE_CLASS: Record<SpinnerSize, string> = {
  sm: "h-4 w-4 border-2",
  md: "h-8 w-8 border-2",
  lg: "h-12 w-12 border-4",
};

export function LoadingSpinner({
  size = "md",
  label = "Loading",
  className,
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn("flex items-center justify-center", className)}
    >
      <div
        className={cn(
          "animate-spin rounded-full border-current border-t-transparent text-primary",
          SIZE_CLASS[size]
        )}
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
