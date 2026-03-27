"use client";

/**
 * web/src/components/transfers/OutgoingTable.tsx
 *
 * Read-only table of transfers initiated by the connected actor.
 * Shows material ID, recipient, quantity, date, and color-coded status badge.
 */

import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { TransferStatusBadge } from "./TransferStatusBadge";
import type { OutgoingTableProps } from "@/types";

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

export function OutgoingTable({ transfers }: OutgoingTableProps) {
  if (transfers.length === 0) {
    return (
      <div className="flex min-h-[160px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        No transfers sent yet
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Transfer ID</TableHead>
          <TableHead>Material</TableHead>
          <TableHead>To</TableHead>
          <TableHead>Quantity</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transfers.map((transfer) => (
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
            <TableCell className="font-mono text-xs" title={transfer.to}>
              {truncateAddress(transfer.to)}
            </TableCell>
            <TableCell>{transfer.quantity}</TableCell>
            <TableCell>{formatDate(transfer.dateCreated)}</TableCell>
            <TableCell>
              <TransferStatusBadge status={transfer.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
