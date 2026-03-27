"use client";

/**
 * web/src/components/transfers/RequestTransferForm.tsx
 *
 * Form for requesting a new material transfer.
 * Fields: Material (dropdown from owned materials), Recipient address, Quantity + unit.
 *
 * Uses react-hook-form + zod for validation (DECISION 2).
 * Uses sonner for toast notifications (DECISION 1).
 * Calls useTransferActions — never instantiates Contract directly.
 * Uses useMaterials to populate the material selector from the connected wallet.
 */

import { useEffect } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ethers } from "ethers";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTransferActions } from "@/hooks/useTransferActions";
import { useMaterials } from "@/hooks/useMaterials";
import { useWallet } from "@/hooks/useWallet";
import type { RequestTransferFormProps, IMongoMaterial } from "@/types";

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const schema = z.object({
  materialId: z
    .string()
    .trim()
    .min(1, "Please select a material")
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
  const { address } = useWallet();
  const { requestTransfer, requestState } = useTransferActions();
  const { materials, isLoading: materialsLoading } = useMaterials(address ?? undefined);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  // Derive selectedMaterial from the watched form value so it auto-clears on reset()
  const watchedMaterialId = useWatch({ control, name: "materialId", defaultValue: "" });
  const selectedMaterial: IMongoMaterial | null =
    materials.find((m) => m.id === watchedMaterialId) ?? null;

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

  function handleMaterialChange(value: string) {
    setValue("materialId", value, { shouldValidate: true });
  }

  async function onSubmit(values: FormValues) {
    await requestTransfer(
      BigInt(values.materialId),
      values.toAddress,
      BigInt(values.quantity)
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Material selector */}
      <div className="space-y-1.5">
        <Label htmlFor="materialId">Material</Label>
        <Controller
          name="materialId"
          control={control}
          defaultValue=""
          render={({ field }) => (
            <Select
              value={field.value || null}
              onValueChange={(value) => {
                field.onChange(value ?? "");
                handleMaterialChange(value ?? "");
              }}
            >
              <SelectTrigger
                id="materialId"
                className="w-full"
                aria-invalid={!!errors.materialId}
              >
                <SelectValue placeholder={materialsLoading ? "Loading…" : "Select a material"}>
                  {field.value && selectedMaterial
                    ? `${selectedMaterial.mineralType} #${selectedMaterial.id} — ${selectedMaterial.quantity} ${selectedMaterial.unit}`
                    : field.value
                      ? field.value
                      : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {materials.length === 0 && !materialsLoading && (
                  <div className="px-2 py-3 text-sm text-muted-foreground text-center">
                    No materials found
                  </div>
                )}
                {materials.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.mineralType} #{m.id} — {m.quantity} {m.unit}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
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

      {/* Quantity with unit label */}
      <div className="space-y-1.5">
        <Label htmlFor="quantity">Quantity</Label>
        <div className="flex gap-2 items-center">
          <Input
            id="quantity"
            placeholder="e.g. 100"
            className="flex-1"
            {...register("quantity")}
            aria-invalid={!!errors.quantity}
          />
          {selectedMaterial && (
            <span className="text-sm text-muted-foreground w-12 shrink-0">
              {selectedMaterial.unit}
            </span>
          )}
        </div>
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
