"use client";

/**
 * web/src/components/admin/ActorTable.tsx
 *
 * Displays all registered actors in a Shadcn Table.
 * Action buttons are conditional on actor status.
 * Destructive confirmation uses AlertDialog — semantically correct for
 * irreversible actions (replaces the previous Dialog-based approach).
 *
 * DECISION 7 NOTE: ActorStatus is a const enum. Runtime comparisons against
 * actor.status use numeric literals:
 *   0 = ActorStatus.Pending
 *   1 = ActorStatus.Approved
 *   2 = ActorStatus.Rejected
 *   3 = ActorStatus.Canceled
 */

import React from "react";
import { Loader2 } from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ActorRoleLabel } from "@/types";
import type { ActorTableProps, IMongoActor } from "@/types";

// ---------------------------------------------------------------------------
// Helper: truncate address
// ---------------------------------------------------------------------------

function truncateAddress(address: string): string {
  if (address.length <= 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

// ---------------------------------------------------------------------------
// Helper: format date
// ---------------------------------------------------------------------------

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: number | undefined }) {
  // 0 = Pending, 1 = Approved, 2 = Rejected, 3 = Canceled
  const resolved = status ?? 0;

  if (resolved === 1) {
    return (
      <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
        Approved
      </Badge>
    );
  }
  if (resolved === 2) {
    return (
      <Badge variant="destructive" className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
        Rejected
      </Badge>
    );
  }
  if (resolved === 3) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Canceled
      </Badge>
    );
  }
  // 0 = Pending (default)
  return (
    <Badge className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
      Pending
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Role badge
// ---------------------------------------------------------------------------

const roleBadgeClass: Record<number, string> = {
  0: "border-border text-muted-foreground",
  1: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-300",
  2: "border-yellow-200 bg-yellow-50 text-yellow-700 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
  3: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300",
  4: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
  5: "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950 dark:text-purple-300",
  6: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  7: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300",
};

function RoleBadge({ role }: { role: number }) {
  const label = ActorRoleLabel[role as keyof typeof ActorRoleLabel] ?? "Unknown";
  const cls = roleBadgeClass[role] ?? "border-border text-muted-foreground";
  return <Badge variant="outline" className={cls}>{label}</Badge>;
}

// ---------------------------------------------------------------------------
// Confirm deactivate alert dialog
// ---------------------------------------------------------------------------

interface ConfirmDeactivateDialogProps {
  actorName: string;
  onConfirm: () => void;
  triggerLabel?: string;
  triggerClassName?: string;
}

function ConfirmDeactivateDialog({
  actorName,
  onConfirm,
  triggerLabel = "Deactivate",
  triggerClassName,
}: ConfirmDeactivateDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            className={
              triggerClassName ??
              "border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-900"
            }
          >
            {triggerLabel}
          </Button>
        }
      />
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Deactivate Actor</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to deactivate{" "}
            <span className="font-semibold text-foreground">{actorName}</span>?
            They will lose access to the platform. This action can only be
            reversed by re-registering.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            Deactivate
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ---------------------------------------------------------------------------
// Action cell
// ---------------------------------------------------------------------------

interface ActionCellProps {
  actor: IMongoActor;
  onApprove: (address: string) => Promise<void>;
  onReject: (address: string) => Promise<void>;
  onDeactivate: (address: string) => Promise<void>;
  isProcessing: boolean;
}

function ActionCell({
  actor,
  onApprove,
  onReject,
  onDeactivate,
  isProcessing,
}: ActionCellProps) {
  if (isProcessing) {
    return (
      <div className="flex items-center gap-1">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <span className="text-xs text-muted-foreground">Processing…</span>
      </div>
    );
  }

  // resolved status: 0=Pending, 1=Approved, 2=Rejected, 3=Canceled
  const status = actor.status ?? 0;

  if (status === 0) {
    // Pending — show Approve and Reject
    return (
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          className="bg-emerald-600 text-white hover:bg-emerald-700"
          onClick={() => void onApprove(actor.actorAddress)}
        >
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="border-destructive text-destructive hover:bg-destructive/10"
          onClick={() => void onReject(actor.actorAddress)}
        >
          Reject
        </Button>
      </div>
    );
  }

  if (status === 1) {
    // Approved — show Deactivate with AlertDialog confirmation
    return (
      <ConfirmDeactivateDialog
        actorName={actor.name}
        onConfirm={() => void onDeactivate(actor.actorAddress)}
      />
    );
  }

  // Rejected (2) or Canceled (3) — no actions
  return <span className="text-muted-foreground text-xs">—</span>;
}

// ---------------------------------------------------------------------------
// Loading skeleton rows
// ---------------------------------------------------------------------------

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-4 w-32" /></TableCell>
          <TableCell><Skeleton className="h-4 w-28" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          <TableCell><Skeleton className="h-5 w-16" /></TableCell>
          <TableCell><Skeleton className="h-4 w-20" /></TableCell>
          <TableCell><Skeleton className="h-8 w-24" /></TableCell>
        </TableRow>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function ActorTable({
  actors,
  onApprove,
  onReject,
  onDeactivate,
  processingAddress,
}: ActorTableProps & { isLoading?: boolean }) {
  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Address</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Registered</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {actors.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={7}
                className="py-12 text-center text-sm text-muted-foreground"
              >
                No actors registered yet.
              </TableCell>
            </TableRow>
          ) : (
            actors.map((actor) => (
              <TableRow key={actor.actorAddress}>
                <TableCell>
                  <span className="font-mono text-xs text-muted-foreground">
                    {truncateAddress(actor.actorAddress)}
                  </span>
                </TableCell>
                <TableCell className="font-medium">{actor.name}</TableCell>
                <TableCell>
                  <RoleBadge role={actor.role} />
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {actor.location}
                </TableCell>
                <TableCell>
                  <StatusBadge status={actor.status} />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {formatDate(actor.indexedAt)}
                </TableCell>
                <TableCell>
                  <ActionCell
                    actor={actor}
                    onApprove={onApprove}
                    onReject={onReject}
                    onDeactivate={onDeactivate}
                    isProcessing={
                      processingAddress === actor.actorAddress
                    }
                  />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading variant — exported separately for use in the page
// ---------------------------------------------------------------------------

export function ActorTableSkeleton() {
  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Address</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Registered</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <SkeletonRows />
        </TableBody>
      </Table>
    </div>
  );
}
