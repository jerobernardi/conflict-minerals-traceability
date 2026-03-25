"use client";

/**
 * web/src/components/materials/TransferInitiationForm.tsx
 *
 * Form to request a transfer of a material to another actor.
 * Only shown when the connected address is the material owner.
 *
 * On-chain call: requestTransfer(signer, materialId, recipientAddress, quantity)
 * (see web/src/lib/contract.ts)
 *
 * Validation:
 * - recipientAddress must be a valid Ethereum address (ethers.isAddress)
 * - quantity must be a positive integer ≤ material.quantity
 *
 * Toast via sonner (DECISION 1).
 * Forms via react-hook-form + zod (DECISION 2).
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { ethers } from "ethers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { useWallet } from "@/hooks/useWallet";
import { requestTransfer } from "@/lib/contract";
import type { TransferInitiationFormProps } from "@/types";

// ---------------------------------------------------------------------------
// Zod schema factory (closes over material.quantity for max validation)
// ---------------------------------------------------------------------------

function buildSchema(maxQuantity: bigint) {
  return z.object({
    recipientAddress: z
      .string()
      .min(1, "Recipient address is required")
      .refine(
        (v) => ethers.isAddress(v),
        { message: "Must be a valid Ethereum address (0x...)" }
      ),
    quantity: z
      .string()
      .min(1, "Quantity is required")
      .refine(
        (v) => {
          const n = Number(v);
          return !isNaN(n) && n > 0 && Number.isInteger(n);
        },
        { message: "Quantity must be a positive whole number" }
      )
      .refine(
        (v) => {
          try {
            return BigInt(v) <= maxQuantity;
          } catch {
            return false;
          }
        },
        { message: `Cannot exceed available quantity (${maxQuantity.toString()})` }
      ),
  });
}

type TransferFormValues = {
  recipientAddress: string;
  quantity: string;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TransferInitiationForm({
  material,
  onSuccess,
}: TransferInitiationFormProps) {
  const { signer } = useWallet();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const maxQuantity = (() => {
    try {
      return BigInt(material.quantity);
    } catch {
      return BigInt(0);
    }
  })();

  const schema = buildSchema(maxQuantity);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransferFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      recipientAddress: "",
      quantity: "",
    },
  });

  async function onSubmit(values: TransferFormValues) {
    if (!signer) {
      setSubmitError("Wallet not connected — please connect MetaMask first.");
      return;
    }

    setSubmitError(null);

    try {
      await requestTransfer(
        signer,
        BigInt(material.id),
        values.recipientAddress,
        BigInt(values.quantity)
      );
      toast.success("Transfer requested", {
        description: `Sent ${values.quantity} ${material.unit} of ${material.mineralType} to ${values.recipientAddress.slice(0, 8)}…`,
      });
      reset();
      onSuccess();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Transaction failed";
      if (
        message.includes("user rejected") ||
        message.includes("ACTION_REJECTED")
      ) {
        setSubmitError("Transaction was rejected in MetaMask.");
      } else {
        setSubmitError(message);
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ArrowLeftRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h3 className="text-sm font-semibold">Initiate Transfer</h3>
      </div>
      <Separator />

      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
        {/* Recipient address */}
        <div className="space-y-1.5">
          <Label htmlFor="tf-recipient">Recipient address</Label>
          <Input
            id="tf-recipient"
            placeholder="0x..."
            className="font-mono text-sm"
            {...register("recipientAddress")}
            disabled={isSubmitting}
          />
          {errors.recipientAddress && (
            <p className="text-xs text-destructive">
              {errors.recipientAddress.message}
            </p>
          )}
        </div>

        {/* Quantity */}
        <div className="space-y-1.5">
          <Label htmlFor="tf-quantity">
            Quantity{" "}
            <span className="text-muted-foreground font-normal">
              (max {material.quantity} {material.unit})
            </span>
          </Label>
          <Input
            id="tf-quantity"
            type="number"
            min="1"
            max={material.quantity}
            step="1"
            placeholder={material.quantity}
            {...register("quantity")}
            disabled={isSubmitting}
          />
          {errors.quantity && (
            <p className="text-xs text-destructive">{errors.quantity.message}</p>
          )}
        </div>

        {/* Error */}
        {submitError && (
          <Alert variant="destructive">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}

        {/* Submit */}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {isSubmitting ? "Requesting transfer…" : "Request transfer"}
        </Button>
      </form>
    </div>
  );
}
