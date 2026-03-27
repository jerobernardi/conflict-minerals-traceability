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
 * Parent materials are selected via checkboxes populated from useMaterials().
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
import { useMaterials } from "@/hooks/useMaterials";
import { createDerivedMaterial } from "@/lib/contract";
import type { CreateDerivedMaterialFormProps, IMongoMaterial } from "@/types";

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const createDerivedSchema = z.object({
  mineralType: z
    .string()
    .min(1, "Mineral type is required")
    .max(64, "Mineral type must be 64 characters or fewer"),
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

type CreateDerivedFormValues = z.infer<typeof createDerivedSchema>;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CreateDerivedMaterialForm({
  onSuccess,
}: CreateDerivedMaterialFormProps) {
  const { signer, address } = useWallet();
  const { materials, isLoading: materialsLoading } = useMaterials(address ?? undefined);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [parentIdsError, setParentIdsError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateDerivedFormValues>({
    resolver: zodResolver(createDerivedSchema),
    defaultValues: {
      mineralType: "",
      quantity: "",
      unit: "kg",
    },
  });

  function toggleParent(materialId: string, material: IMongoMaterial) {
    const next = new Set(selectedIds);
    if (next.has(materialId)) {
      next.delete(materialId);
    } else {
      next.add(materialId);
      // Auto-populate unit from the first selected parent material
      if (next.size === 1) {
        setValue("unit", material.unit, { shouldValidate: false });
      }
    }
    setSelectedIds(next);
    // Clear parent IDs error when user selects at least one
    if (next.size > 0) setParentIdsError(null);
  }

  async function onSubmit(values: CreateDerivedFormValues) {
    if (!signer) {
      setSubmitError("Wallet not connected — please connect MetaMask first.");
      return;
    }

    if (selectedIds.size === 0) {
      setParentIdsError("Select at least one parent material.");
      return;
    }

    setSubmitError(null);
    setParentIdsError(null);

    try {
      const ids = Array.from(selectedIds).map((id) => BigInt(id));
      // Convert decimal quantity to integer by multiplying by 1000.
      // Stored on-chain as milli-units (e.g. 450.5 kg → 450500 milli-kg).
      const quantityMillis = BigInt(Math.round(Number(values.quantity) * 1000));
      await createDerivedMaterial(
        signer,
        values.mineralType,
        ids,
        quantityMillis,
        values.unit
      );
      toast.success("Derived material created", {
        description: `${values.mineralType} derived from ${ids.length} parent material${ids.length !== 1 ? "s" : ""}.`,
      });
      reset();
      setSelectedIds(new Set());
      onSuccess();
    } catch (err) {
      if (err instanceof Error) {
        const message = err.message;
        if (
          message.includes("user rejected") ||
          message.includes("ACTION_REJECTED")
        ) {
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

      {/* Parent materials — checkbox list */}
      <div className="space-y-1.5">
        <Label>Parent materials</Label>
        {materialsLoading ? (
          <p className="text-xs text-muted-foreground">Loading your materials…</p>
        ) : materials.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No materials found. You must own materials to create a derived material.
          </p>
        ) : (
          <div className="rounded-lg border border-input divide-y divide-border max-h-48 overflow-y-auto">
            {materials.map((m) => {
              const isChecked = selectedIds.has(m.id);
              return (
                <label
                  key={m.id}
                  className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-input accent-primary"
                    checked={isChecked}
                    onChange={() => toggleParent(m.id, m)}
                    disabled={isSubmitting}
                  />
                  <span className="text-sm">
                    <span className="font-medium">#{m.id}</span>
                    {" — "}
                    {m.mineralType}
                    {" ("}
                    {m.quantity} {m.unit}
                    {")"}
                  </span>
                </label>
              );
            })}
          </div>
        )}
        {selectedIds.size > 0 && (
          <p className="text-xs text-muted-foreground">
            {selectedIds.size} parent material{selectedIds.size !== 1 ? "s" : ""} selected
          </p>
        )}
        {parentIdsError && (
          <p className="text-xs text-destructive">{parentIdsError}</p>
        )}
      </div>

      {/* Quantity + unit row */}
      <div className="flex gap-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="dm-quantity">Output quantity</Label>
          <Input
            id="dm-quantity"
            type="number"
            min="0.001"
            step="0.001"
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
