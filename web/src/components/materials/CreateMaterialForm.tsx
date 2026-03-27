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
        return !isNaN(n) && n > 0;
      },
      { message: "Quantity must be a positive number" }
    )
    .refine(
      (v) => /^\d+(\.\d{1,3})?$/.test(v),
      { message: "Maximum 3 decimal places allowed" }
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
      // Convert decimal quantity to integer by multiplying by 1000.
      // Stored on-chain as milli-units (e.g. 500.5 kg → 500500 milli-kg).
      // The unit label remains as-is (kg, tons, g…).
      const quantityMillis = BigInt(Math.round(Number(values.quantity) * 1000));
      await createMaterial(
        signer,
        values.mineralType,
        values.origin,
        quantityMillis,
        values.unit
      );
      toast.success("Mineral batch created", {
        description: `${values.quantity} ${values.unit} of ${values.mineralType} recorded on-chain.`,
      });
      reset();
      onSuccess();
    } catch (err) {
      if (err instanceof Error) {
        const message = err.message;
        if (message.includes("user rejected") || message.includes("ACTION_REJECTED")) {
          setSubmitError("Transaction was rejected in MetaMask.");
          return;
        }
        // ethers v6 CALL_EXCEPTION carries revert data in err.data
        const data: string | undefined = (err as { data?: string }).data;
        if (data && data.length >= 10) {
          const selector = data.slice(0, 10).toLowerCase();
          const REVERT_MESSAGES: Record<string, string> = {
            "0x4a0bfec1": "Not authorized to create materials",
            "0x33c4a982": "Insufficient role — only registered actors may create materials",
            "0xf4c463e9": "Your account is not active — awaiting approval",
          };
          const known = REVERT_MESSAGES[selector];
          if (known) {
            setSubmitError(known);
            return;
          }
        }
        const match = message.match(/reason="([^"]+)"/);
        setSubmitError(match?.[1] ?? message);
      } else {
        setSubmitError("Transaction failed");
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
            min="0.001"
            step="0.001"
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
