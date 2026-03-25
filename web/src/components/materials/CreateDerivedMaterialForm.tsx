"use client";

/**
 * web/src/components/materials/CreateDerivedMaterialForm.tsx
 *
 * Form for creating a derived material from one or more parent materials.
 * Visible to Smelters (2), Manufacturers (3), and OEMs (4).
 *
 * On-chain call: createDerivedMaterial(signer, mineralType, parentIds[], quantity, unit)
 * (see web/src/lib/contract.ts)
 *
 * Form validation via react-hook-form + zod (DECISION 2).
 * Toast via sonner (DECISION 1).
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
import { createDerivedMaterial } from "@/lib/contract";
import type { CreateDerivedMaterialFormProps } from "@/types";

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

/**
 * Validates that parentIds is a comma-separated list of one or more
 * positive integers (uint256-compatible).
 */
const parentIdsSchema = z
  .string()
  .min(1, "At least one parent ID is required")
  .refine(
    (v) => {
      const parts = v.split(",").map((s) => s.trim());
      return (
        parts.length > 0 &&
        parts.every((p) => p.length > 0 && /^\d+$/.test(p) && BigInt(p) > BigInt(0))
      );
    },
    {
      message:
        "Enter one or more positive whole-number IDs separated by commas (e.g. 1, 2, 3)",
    }
  );

const createDerivedSchema = z.object({
  mineralType: z
    .string()
    .min(1, "Mineral type is required")
    .max(64, "Mineral type must be 64 characters or fewer"),
  parentIds: parentIdsSchema,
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

type CreateDerivedFormValues = z.infer<typeof createDerivedSchema>;

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function parseParentIds(raw: string): bigint[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map((s) => BigInt(s));
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CreateDerivedMaterialForm({
  onSuccess,
}: CreateDerivedMaterialFormProps) {
  const { signer } = useWallet();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateDerivedFormValues>({
    resolver: zodResolver(createDerivedSchema),
    defaultValues: {
      mineralType: "",
      parentIds: "",
      quantity: "",
      unit: "kg",
    },
  });

  async function onSubmit(values: CreateDerivedFormValues) {
    if (!signer) {
      setSubmitError("Wallet not connected — please connect MetaMask first.");
      return;
    }

    setSubmitError(null);

    try {
      const ids = parseParentIds(values.parentIds);
      await createDerivedMaterial(
        signer,
        values.mineralType,
        ids,
        BigInt(values.quantity),
        values.unit
      );
      toast.success("Derived material created", {
        description: `${values.mineralType} derived from ${ids.length} parent material${ids.length !== 1 ? "s" : ""}.`,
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
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
      {/* Mineral type */}
      <div className="space-y-1.5">
        <Label htmlFor="dm-mineralType">Output mineral type</Label>
        <Input
          id="dm-mineralType"
          placeholder="e.g. Refined Cobalt, Battery-grade Lithium"
          {...register("mineralType")}
          disabled={isSubmitting}
        />
        {errors.mineralType && (
          <p className="text-xs text-destructive">
            {errors.mineralType.message}
          </p>
        )}
      </div>

      {/* Parent IDs */}
      <div className="space-y-1.5">
        <Label htmlFor="dm-parentIds">Parent material IDs</Label>
        <Input
          id="dm-parentIds"
          placeholder="1, 2, 3"
          {...register("parentIds")}
          disabled={isSubmitting}
        />
        <p className="text-xs text-muted-foreground">
          Comma-separated on-chain IDs of the source materials used as input.
        </p>
        {errors.parentIds && (
          <p className="text-xs text-destructive">{errors.parentIds.message}</p>
        )}
      </div>

      {/* Quantity + unit row */}
      <div className="flex gap-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="dm-quantity">Output quantity</Label>
          <Input
            id="dm-quantity"
            type="number"
            min="1"
            step="1"
            placeholder="450"
            {...register("quantity")}
            disabled={isSubmitting}
          />
          {errors.quantity && (
            <p className="text-xs text-destructive">
              {errors.quantity.message}
            </p>
          )}
        </div>

        <div className="w-28 space-y-1.5">
          <Label htmlFor="dm-unit">Unit</Label>
          <Input
            id="dm-unit"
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
        {isSubmitting ? "Creating on-chain…" : "Create derived material"}
      </Button>
    </form>
  );
}
