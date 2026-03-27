"use client";

/**
 * web/src/components/certificates/CertificateRequestCard.tsx
 *
 * Displays a single certificate request with status badge, metadata, and
 * optional "Review" button for Certifiers viewing pending requests.
 */

import Link from "next/link";
import { CalendarDays, FileText, User, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useActorRole } from "@/hooks/useActorRole";
import type { CertificateRequestCardProps } from "@/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Human-readable labels for CertificateType enum values.
 * DECISION 7: numeric keys because const enum is erased across modules.
 * 0=Origin, 1=Quality, 2=Sustainability, 3=ISO9001, 4=ISO14001, 5=RMI, 6=ITSCI, 7=ConflictFree
 */
const CERTIFICATE_TYPE_LABELS: Record<number, string> = {
  0: "Origin",
  1: "Quality",
  2: "Sustainability",
  3: "ISO 9001",
  4: "ISO 14001",
  5: "RMI",
  6: "ITSCI",
  7: "Conflict Free",
};

/**
 * Status badge styling by CertificateRequestStatus ordinal.
 * 0=Pending (amber), 1=Approved (green), 2=Rejected (red)
 */
const STATUS_BADGE_CLASSES: Record<number, string> = {
  0: "bg-amber-100 text-amber-700 border-amber-200",
  1: "bg-emerald-100 text-emerald-700 border-emerald-200",
  2: "bg-red-100 text-red-700 border-red-200",
};

const STATUS_LABELS: Record<number, string> = {
  0: "Pending",
  1: "Approved",
  2: "Rejected",
};

function truncateAddress(addr: string): string {
  if (addr.length <= 12) return addr;
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

function formatDate(isoString: string): string {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "--";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CertificateRequestCard({
  request,
  onAction,
}: CertificateRequestCardProps) {
  const { role } = useActorRole();

  // CertificateRequestStatus.Pending = 0
  const isPending = request.status === 0;
  // ActorRole.Certifier = 6
  const isCertifier = role === 6;

  return (
    <Card>
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-sm font-semibold">
          {CERTIFICATE_TYPE_LABELS[request.certificateType] ?? "Unknown"} Certificate
        </CardTitle>
        <Badge
          variant="outline"
          className={STATUS_BADGE_CLASSES[request.status] ?? STATUS_BADGE_CLASSES[0]}
        >
          {STATUS_LABELS[request.status] ?? "Unknown"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-2.5 text-sm">
        {/* Material ID */}
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-muted-foreground">Material:</span>
          <Link
            href={`/materials/${request.materialId}`}
            className="font-medium underline underline-offset-2 hover:text-primary"
          >
            #{request.materialId}
          </Link>
        </div>

        {/* Requester address */}
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-muted-foreground">Requester:</span>
          <span className="font-mono text-xs">
            {truncateAddress(request.requesterAddress)}
          </span>
        </div>

        {/* Notes */}
        {request.notes && (
          <div className="flex items-start gap-2">
            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-muted-foreground leading-relaxed">
              {request.notes}
            </p>
          </div>
        )}

        {/* Date */}
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-muted-foreground">Submitted:</span>
          <span>{formatDate(request.createdAt)}</span>
        </div>

        {/* Rejection reason */}
        {/* CertificateRequestStatus.Rejected = 2 */}
        {request.status === 2 && request.rejectionReason && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 border border-red-200">
            <span className="font-medium">Rejection reason: </span>
            {request.rejectionReason}
          </div>
        )}

        {/* Approved with certificate ID */}
        {/* CertificateRequestStatus.Approved = 1 */}
        {request.status === 1 && request.certificateId && (
          <div className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700 border border-emerald-200">
            Certificate #{request.certificateId} issued
          </div>
        )}

        {/* Review button for Certifiers viewing pending requests */}
        {isCertifier && isPending && onAction && (
          <Button
            variant="outline"
            size="sm"
            className="mt-2 w-full"
            onClick={onAction}
          >
            Review Request
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
