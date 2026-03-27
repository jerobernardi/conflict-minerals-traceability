"use client";

/**
 * web/src/components/certificates/ReviewCertificateRequestDialog.tsx
 *
 * Dialog for Certifiers to review pending certificate requests.
 * Two paths: approve (issue certificate on-chain first) or reject (with reason).
 *
 * Toasts: sonner (DECISION 1)
 */

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { IssueCertificateForm } from "@/components/certificates/IssueCertificateForm";
import { useWallet } from "@/hooks/useWallet";
import type { ReviewCertificateRequestDialogProps } from "@/types";

// ---------------------------------------------------------------------------
// CertificateType labels (DECISION 7: numeric keys)
// 0=Origin, 1=Quality, 2=Sustainability, 3=ISO9001, 4=ISO14001, 5=RMI, 6=ITSCI, 7=ConflictFree
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

export function ReviewCertificateRequestDialog({
  request,
  open,
  onOpenChange,
  onSuccess,
}: ReviewCertificateRequestDialogProps) {
  const { address } = useWallet();

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const certTypeLabel =
    CERTIFICATE_TYPE_LABELS[request.certificateType] ?? "Unknown";

  // -----------------------------------------------------------------------
  // Approve: called after IssueCertificateForm succeeds on-chain
  // -----------------------------------------------------------------------
  async function handleApprove(certificateId?: string) {
    if (!address) return;

    setError(null);

    try {
      const res = await fetch(`/api/certificate-requests/${request._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          reviewerAddress: address,
          certificateId: certificateId ?? "",
        }),
      });

      const json = (await res.json()) as {
        data: unknown;
        error: string | null;
      };

      if (!res.ok || json.error) {
        throw new Error(json.error ?? "Failed to approve request");
      }

      toast.success("Certificate request approved");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to approve request";
      setError(message);
      toast.error(message);
    }
  }

  // -----------------------------------------------------------------------
  // Reject
  // -----------------------------------------------------------------------
  async function handleReject() {
    if (!address || !rejectionReason.trim()) return;

    setIsRejecting(true);
    setError(null);

    try {
      const res = await fetch(`/api/certificate-requests/${request._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          reviewerAddress: address,
          rejectionReason: rejectionReason.trim(),
        }),
      });

      const json = (await res.json()) as {
        data: unknown;
        error: string | null;
      };

      if (!res.ok || json.error) {
        throw new Error(json.error ?? "Failed to reject request");
      }

      toast.success("Certificate request rejected");
      setShowRejectForm(false);
      setRejectionReason("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to reject request";
      setError(message);
      toast.error(message);
    } finally {
      setIsRejecting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setShowRejectForm(false);
          setRejectionReason("");
          setError(null);
        }
      }}
    >
      <DialogContent className="max-w-lg sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Review Certificate Request</DialogTitle>
          <DialogDescription>
            {certTypeLabel} certificate for Material #{request.materialId}
          </DialogDescription>
        </DialogHeader>

        {/* Request details */}
        <div className="space-y-2 text-sm">
          <div>
            <span className="text-muted-foreground">Requester: </span>
            <span className="font-mono text-xs">
              {truncateAddress(request.requesterAddress)}
            </span>
          </div>
          {request.notes && (
            <div>
              <span className="text-muted-foreground">Notes: </span>
              <span>{request.notes}</span>
            </div>
          )}
          <div>
            <span className="text-muted-foreground">Submitted: </span>
            <span>{formatDate(request.createdAt)}</span>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Separator />

        {/* Approve section: Issue certificate on-chain */}
        {!showRejectForm && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">
              Approve and Issue Certificate
            </h3>
            <p className="text-xs text-muted-foreground">
              Fill out the certificate details below. The certificate will be
              issued on-chain and the request will be marked as approved.
            </p>
            <IssueCertificateForm
              materialId={BigInt(request.materialId)}
              onSuccess={handleApprove}
            />
          </div>
        )}

        <Separator />

        {/* Reject section */}
        {!showRejectForm ? (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setShowRejectForm(true)}
          >
            Reject Request
          </Button>
        ) : (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-red-700">
              Reject Certificate Request
            </h3>
            <div className="space-y-1.5">
              <Label htmlFor="rejection-reason">Rejection Reason</Label>
              <Textarea
                id="rejection-reason"
                placeholder="Explain why this request is being rejected..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                disabled={isRejecting}
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={isRejecting || !rejectionReason.trim()}
                onClick={() => void handleReject()}
              >
                {isRejecting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  "Confirm Rejection"
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isRejecting}
                onClick={() => {
                  setShowRejectForm(false);
                  setRejectionReason("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
