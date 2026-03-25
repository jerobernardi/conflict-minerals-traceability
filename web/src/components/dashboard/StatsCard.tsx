"use client";

/**
 * web/src/components/dashboard/StatsCard.tsx
 *
 * Single metric card used on the dashboard. Shows a label, numeric value,
 * and Lucide icon. Renders a Skeleton of identical dimensions while loading.
 * Renders "—" (not 0) when value is undefined.
 */

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { StatsCardProps } from "@/types";

export function StatsCard({ label, value, icon: Icon, isLoading }: StatsCardProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-4 rounded" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mt-1" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tracking-tight">
          {value !== undefined ? value.toLocaleString() : "—"}
        </p>
      </CardContent>
    </Card>
  );
}
