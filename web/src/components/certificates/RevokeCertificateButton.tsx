"use client";

/**
 * web/src/components/certificates/RevokeCertificateButton.tsx
 *
 * Button that opens a confirmation dialog before revoking a certificate on-chain.
 *
 * Renders nothing if the connected wallet does not match issuerAddress.
 * Uses Shadcn AlertDialog for the confirmation prompt.
 * Requires a reason string before the on-chain call is sent.
 *
 * On-chain call: revokeCertificate(signer, certificateId, reason)
 */

import { useState } from "react";
import { Loader2, ShieldOff } from "lucide-react";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWallet } from "@/hooks/useWallet";
import { revokeCertificate } from "@/lib/contract";
import type { RevokeCertificateButtonProps } from "@/types";

export function RevokeCertificateButton({
  certificateId,
  issuerAddress,
  onSuccess,
}: RevokeCertificateButtonProps) {
  const { signer, address } = useWallet();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  // Only render when the connected wallet is the original issuer
  if (!address || address.toLowerCase() !== issuerAddress.toLowerCase()) {
    return null;
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      // Reset state when dialog closes
      setReason("");
      setReasonError(null);
      setRevokeError(null);
    }
    setOpen(next);
  }

  async function handleConfirm(e: React.MouseEvent) {
    // Prevent AlertDialog from closing before async work is done
    e.preventDefault();

    if (!reason.trim()) {
      setReasonError("Revocation reason is required");
      return;
    }
    if (!signer) {
      setRevokeError("Wallet not connected.");
      return;
    }

    setReasonError(null);
    setRevokeError(null);
    setIsRevoking(true);

    try {
      await revokeCertificate(signer, certificateId, reason.trim());
      toast.success("Certificate revoked successfully.");
      setOpen(false);
      onSuccess();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Revocation transaction failed";
      setRevokeError(message);
      toast.error("Certificate revocation failed");
    } finally {
      setIsRevoking(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-7 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
          />
        }
      >
        <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
        Revoke
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke Certificate #{certificateId.toString()}</AlertDialogTitle>
          <AlertDialogDescription>
            This action is permanent and cannot be undone on-chain. The
            certificate status will be set to Revoked and the reason will be
            recorded permanently.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="revokeReason">Reason for revocation</Label>
            <textarea
              id="revokeReason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError(null);
              }}
              disabled={isRevoking}
              placeholder="e.g. Certificate issued in error, audit findings invalidated…"
              className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            />
            {reasonError && (
              <p className="text-xs text-red-600">{reasonError}</p>
            )}
          </div>

          {revokeError && (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">{revokeError}</AlertDescription>
            </Alert>
          )}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRevoking}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={isRevoking}
            className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
          >
            {isRevoking ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Revoking…
              </>
            ) : (
              "Revoke Certificate"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
