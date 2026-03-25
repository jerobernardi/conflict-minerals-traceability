"use client";

/**
 * web/src/components/materials/CreateMaterialForm.tsx
 *
 * Form for creating a raw mineral batch on-chain.
 * Visible to Extractors only (role === 1 at the call site).
 *
 * On-chain call: createMaterial(signer, mineralType, origin, quantity, unit)
 * (see web/src/lib/contract.ts)
 *
 * Form validation via react-hook-form + zod (DECISION 2).
 * Toast via sonner (DECISION 1).
 * Three submit states: idle → submitting (disabled button + spinner) → success.
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWallet } from "@/hooks/useWallet";
import { createMaterial } from "@/lib/contract";
import type { CreateMaterialFormProps } from "@/types";

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const createMaterialSchema = z.object({
  mineralType: z
    .string()
    .min(1, "Mineral type is required")
    .max(64, "Mineral type must be 64 characters or fewer"),
  origin: z
    .string()
    .min(1, "Origin / mine location is required")
    .max(128, "Origin must be 128 characters or fewer"),
  quantity: z
    .string()
    .min(1, "Quantity is required")
    .refine(
      (v) => {
        const n = Number(v);
        return !isNaN(n) && n > 0 && Number.isInteger(n);
      },
      { message: "Quantity must be a positive whole number" }
    ),
  unit: z
    .string()
    .min(1, "Unit is required")
    .max(16, "Unit must be 16 characters or fewer"),
});

type CreateMaterialFormValues = z.infer<typeof createMaterialSchema>;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CreateMaterialForm({ onSuccess }: CreateMaterialFormProps) {
  const { signer } = useWallet();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateMaterialFormValues>({
    resolver: zodResolver(createMaterialSchema),
    defaultValues: {
      mineralType: "",
      origin: "",
      quantity: "",
      unit: "kg",
    },
  });

  async function onSubmit(values: CreateMaterialFormValues) {
    if (!signer) {
      setSubmitError("Wallet not connected — please connect MetaMask first.");
      return;
    }

    setSubmitError(null);

    try {
      await createMaterial(
        signer,
        values.mineralType,
        values.origin,
        BigInt(values.quantity),
        values.unit
      );
      toast.success("Mineral batch created", {
        description: `${values.quantity} ${values.unit} of ${values.mineralType} recorded on-chain.`,
      });
      reset();
      onSuccess();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Transaction failed";
      // Surface user-friendly message for MetaMask rejections
      if (message.includes("user rejected") || message.includes("ACTION_REJECTED")) {
        setSubmitError("Transaction was rejected in MetaMask.");
      } else {
        setSubmitError(message);
      }
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
      {/* Mineral type */}
      <div className="space-y-1.5">
        <Label htmlFor="mineralType">Mineral type</Label>
        <Input
          id="mineralType"
          placeholder="e.g. Cobalt, Coltan, Tantalum, Gold"
          {...register("mineralType")}
          disabled={isSubmitting}
        />
        {errors.mineralType && (
          <p className="text-xs text-destructive">{errors.mineralType.message}</p>
        )}
      </div>

      {/* Origin */}
      <div className="space-y-1.5">
        <Label htmlFor="origin">Origin / mine location</Label>
        <Input
          id="origin"
          placeholder="e.g. Kolwezi, Democratic Republic of Congo"
          {...register("origin")}
          disabled={isSubmitting}
        />
        {errors.origin && (
          <p className="text-xs text-destructive">{errors.origin.message}</p>
        )}
      </div>

      {/* Quantity + unit row */}
      <div className="flex gap-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="quantity">Quantity</Label>
          <Input
            id="quantity"
            type="number"
            min="1"
            step="1"
            placeholder="500"
            {...register("quantity")}
            disabled={isSubmitting}
          />
          {errors.quantity && (
            <p className="text-xs text-destructive">{errors.quantity.message}</p>
          )}
        </div>

        <div className="w-28 space-y-1.5">
          <Label htmlFor="unit">Unit</Label>
          <Input
            id="unit"
            placeholder="kg"
            {...register("unit")}
            disabled={isSubmitting}
          />
          {errors.unit && (
            <p className="text-xs text-destructive">{errors.unit.message}</p>
          )}
        </div>
      </div>

      {/* Error */}
      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      {/* Submit */}
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isSubmitting ? "Creating on-chain…" : "Create mineral batch"}
      </Button>
    </form>
  );
}
