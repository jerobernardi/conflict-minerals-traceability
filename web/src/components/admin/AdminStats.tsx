"use client";

/**
 * web/src/components/admin/AdminStats.tsx
 *
 * Stats summary bar displayed above the actor management table.
 * Four cards in a responsive grid (2 cols mobile, 4 cols desktop).
 */

import { Card } from "@/components/ui/card";
import type { AdminStatsProps } from "@/types";

interface StatCardProps {
  label: string;
  count: number;
  borderColor: string;
  textColor: string;
}

function StatCard({ label, count, borderColor, textColor }: StatCardProps) {
  return (
    <Card
      className={`relative overflow-hidden border-l-4 p-4 ${borderColor}`}
    >
      <p className={`text-3xl font-bold tabular-nums ${textColor}`}>{count}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </Card>
  );
}

export function AdminStats({
  total,
  pending,
  approved,
  rejected,
  canceled,
}: AdminStatsProps) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard
        label="Total Actors"
        count={total}
        borderColor="border-l-border"
        textColor="text-foreground"
      />
      <StatCard
        label="Pending Review"
        count={pending}
        borderColor="border-l-amber-400"
        textColor="text-amber-600 dark:text-amber-400"
      />
      <StatCard
        label="Approved"
        count={approved}
        borderColor="border-l-emerald-500"
        textColor="text-emerald-600 dark:text-emerald-400"
      />
      <StatCard
        label="Rejected / Canceled"
        count={rejected + canceled}
        borderColor="border-l-destructive"
        textColor="text-destructive"
      />
    </div>
  );
}
