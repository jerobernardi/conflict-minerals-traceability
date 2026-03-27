"use client";

/**
 * web/src/components/transfers/InboxTable.tsx
 *
 * Displays incoming transfer requests with Accept / Reject action buttons.
 * Action buttons are disabled while `pendingId` matches the row's transfer id
 * (i.e. while a transaction is pending for that specific transfer).
 *
 * Empty state is shown when the transfers array is empty.
 */

import { Loader2, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { TransferStatusBadge } from "./TransferStatusBadge";
import type { InboxTableProps } from "@/types";

/** Truncates an Ethereum address to 0x1234…abcd format */
function truncateAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Formats a Unix timestamp (decimal string) to a locale date string */
function formatDate(dateCreated: string): string {
  const timestamp = parseInt(dateCreated, 10);
  if (isNaN(timestamp)) return "—";
  return new Date(timestamp * 1000).toLocaleDateString();
}

export function InboxTable({
  transfers,
  onAccept,
  onReject,
  pendingId,
}: InboxTableProps) {
  if (transfers.length === 0) {
    return (
      <div className="flex min-h-[160px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        No incoming transfers
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Transfer ID</TableHead>
          <TableHead>Material</TableHead>
          <TableHead>From</TableHead>
          <TableHead>Quantity</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transfers.map((transfer) => {
          const isPending = pendingId === transfer.id;
          // Only show action buttons for Pending transfers (status = 0)
          const isActionable = transfer.status === 0;

          return (
            <TableRow key={transfer.id}>
              <TableCell className="font-mono text-xs">
                #{transfer.id}
              </TableCell>
              <TableCell>
                {transfer.materialName ? (
                  <span>
                    {transfer.materialName}{" "}
                    <span className="font-mono text-xs text-muted-foreground">
                      #{transfer.materialId}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-xs">#{transfer.materialId}</span>
                )}
              </TableCell>
              <TableCell
                className="font-mono text-xs"
                title={transfer.from}
              >
                {truncateAddress(transfer.from)}
              </TableCell>
              <TableCell>{transfer.quantity}</TableCell>
              <TableCell>{formatDate(transfer.dateCreated)}</TableCell>
              <TableCell>
                <TransferStatusBadge status={transfer.status} />
              </TableCell>
              <TableCell className="text-right">
                {isActionable ? (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onAccept(transfer.id)}
                      disabled={isPending}
                      className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
                    >
                      {isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span className="ml-1.5">Accept</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onReject(transfer.id)}
                      disabled={isPending}
                      className="border-destructive/30 text-destructive hover:bg-destructive/10"
                    >
                      {isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span className="ml-1.5">Reject</span>
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
