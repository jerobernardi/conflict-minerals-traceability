"use client";

/**
 * web/src/components/certificates/RequestCertificateForm.tsx
 *
 * Form for actors to request a certificate for one of their materials.
 * Submits to POST /api/certificate-requests.
 *
 * Form validation: react-hook-form + zod (DECISION 2)
 * Toasts: sonner (DECISION 1)
 */

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWallet } from "@/hooks/useWallet";
import type { RequestCertificateFormProps } from "@/types";

// ---------------------------------------------------------------------------
// CertificateType options (DECISION 7: numeric literals, no const enum)
// ---------------------------------------------------------------------------

const CERTIFICATE_TYPE_OPTIONS = [
  { value: "0", label: "Origin" },
  { value: "1", label: "Quality" },
  { value: "2", label: "Sustainability" },
  { value: "3", label: "ISO 9001" },
  { value: "4", label: "ISO 14001" },
  { value: "5", label: "RMI" },
  { value: "6", label: "ITSCI" },
  { value: "7", label: "Conflict Free" },
] as const;

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const schema = z.object({
  certificateType: z.string().min(1, "Certificate type is required"),
  notes: z
    .string()
    .min(10, "Notes must be at least 10 characters")
    .max(1000, "Notes must be 1000 characters or fewer"),
});

type FormValues = z.infer<typeof schema>;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RequestCertificateForm({
  materialId,
  onSuccess,
}: RequestCertificateFormProps) {
  const { address } = useWallet();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      certificateType: "",
      notes: "",
    },
  });

  const onSubmit = handleSubmit(async (values: FormValues) => {
    if (!address) {
      setSubmitError("Wallet not connected. Please connect MetaMask first.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/certificate-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialId,
          requesterAddress: address,
          certificateType: parseInt(values.certificateType, 10),
          notes: values.notes,
        }),
      });

      const json = (await res.json()) as {
        data: unknown;
        error: string | null;
      };

      if (!res.ok || json.error) {
        throw new Error(json.error ?? "Failed to submit certificate request");
      }

      toast.success("Certificate request submitted successfully!");
      reset();
      onSuccess();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to submit certificate request";
      setSubmitError(message);
      toast.error("Failed to submit certificate request");
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      {/* Certificate type */}
      <div className="space-y-1.5">
        <Label htmlFor="req-certificateType">Certificate Type</Label>
        <Controller
          name="certificateType"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value || null}
              disabled={isSubmitting}
              onValueChange={(v) => {
                field.onChange(v ?? "");
              }}
            >
              <SelectTrigger id="req-certificateType" className="w-full">
                <SelectValue placeholder="Select certificate type..." />
              </SelectTrigger>
              <SelectContent>
                {CERTIFICATE_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.certificateType && (
          <p className="text-xs text-red-600">{errors.certificateType.message}</p>
        )}
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <Label htmlFor="req-notes">Notes</Label>
        <Textarea
          id="req-notes"
          placeholder="Explain why this certificate is needed..."
          disabled={isSubmitting}
          {...register("notes")}
        />
        {errors.notes && (
          <p className="text-xs text-red-600">{errors.notes.message}</p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting || !address} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting...
          </>
        ) : (
          "Submit Request"
        )}
      </Button>

      {!address && (
        <p className="text-center text-xs text-muted-foreground">
          Connect your wallet to submit a certificate request.
        </p>
      )}
    </form>
  );
}
