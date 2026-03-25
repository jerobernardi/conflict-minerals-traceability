"use client";

/**
 * web/src/components/transfers/RequestTransferForm.tsx
 *
 * Form for requesting a new material transfer.
 * Fields: Material ID (bigint), Recipient address (ethers.isAddress validation),
 *         Quantity (positive integer).
 *
 * Uses react-hook-form + zod for validation (DECISION 2).
 * Uses sonner for toast notifications (DECISION 1).
 * Calls useTransferActions — never instantiates Contract directly.
 */

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ethers } from "ethers";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useTransferActions } from "@/hooks/useTransferActions";
import type { RequestTransferFormProps } from "@/types";

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const schema = z.object({
  materialId: z
    .string()
    .trim()
    .min(1, "Material ID is required")
    .refine((val) => /^\d+$/.test(val) && BigInt(val) > BigInt(0), {
      message: "Material ID must be a positive integer",
    }),
  toAddress: z
    .string()
    .trim()
    .min(1, "Recipient address is required")
    .refine((val) => ethers.isAddress(val), {
      message: "Must be a valid Ethereum address (0x…)",
    }),
  quantity: z
    .string()
    .trim()
    .min(1, "Quantity is required")
    .refine((val) => /^\d+$/.test(val) && BigInt(val) > BigInt(0), {
      message: "Quantity must be a positive integer",
    }),
});

type FormValues = z.infer<typeof schema>;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RequestTransferForm({ onSuccess }: RequestTransferFormProps) {
  const { requestTransfer, requestState } = useTransferActions();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  // Watch for successful transaction to trigger callback and toast
  useEffect(() => {
    if (requestState.txHash) {
      toast.success("Transfer request submitted", {
        description: `Tx: ${requestState.txHash.slice(0, 10)}…`,
      });
      reset();
      onSuccess();
    }
  }, [requestState.txHash, onSuccess, reset]);

  async function onSubmit(values: FormValues) {
    await requestTransfer(
      BigInt(values.materialId),
      values.toAddress,
      BigInt(values.quantity)
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Material ID */}
      <div className="space-y-1.5">
        <Label htmlFor="materialId">Material ID</Label>
        <Input
          id="materialId"
          placeholder="e.g. 1"
          {...register("materialId")}
          aria-invalid={!!errors.materialId}
        />
        {errors.materialId && (
          <p className="text-xs text-destructive">{errors.materialId.message}</p>
        )}
      </div>

      {/* Recipient address */}
      <div className="space-y-1.5">
        <Label htmlFor="toAddress">Recipient address</Label>
        <Input
          id="toAddress"
          placeholder="0x…"
          className="font-mono text-sm"
          {...register("toAddress")}
          aria-invalid={!!errors.toAddress}
        />
        {errors.toAddress && (
          <p className="text-xs text-destructive">{errors.toAddress.message}</p>
        )}
      </div>

      {/* Quantity */}
      <div className="space-y-1.5">
        <Label htmlFor="quantity">Quantity</Label>
        <Input
          id="quantity"
          placeholder="e.g. 100"
          {...register("quantity")}
          aria-invalid={!!errors.quantity}
        />
        {errors.quantity && (
          <p className="text-xs text-destructive">{errors.quantity.message}</p>
        )}
      </div>

      {/* Contract error */}
      {requestState.error && (
        <Alert variant="destructive">
          <AlertDescription>{requestState.error}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        disabled={requestState.isLoading}
        className="w-full"
      >
        {requestState.isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Submitting…
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" aria-hidden="true" />
            Request transfer
          </>
        )}
      </Button>
    </form>
  );
}
