"use client";

/**
 * web/src/components/actors/ActorRegistrationForm.tsx
 *
 * Registration form that writes a registerActor() transaction on-chain.
 * Uses react-hook-form + zod for validation.
 * The role field renders a base-ui Select via Controller so the value is
 * kept in sync with react-hook-form's state without uncontrolled workarounds.
 *
 * CONST ENUM NOTE (DECISION 7): ActorRole is a const enum — z.nativeEnum()
 * cannot reference it at runtime because the object is erased. The zod schema
 * validates the role as a number in range [1, 7]. The submit handler casts the
 * validated number to ActorRole before passing it to registerActor().
 *
 * BASE-UI SELECT NOTE: The Select component in @/components/ui/select wraps
 * @base-ui/react/select. That primitive's value prop is typed as `string | null`.
 * We store the role as its string representation in the form ("1"–"7") and parse
 * it to a number in the submit handler.
 */

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { registerActor } from "@/lib/contract";
import { useWallet } from "@/hooks/useWallet";
import { ActorRoleLabel } from "@/types";
import type { ActorRole, ActorRegistrationFormProps } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// =============================================================================
// Role descriptions — keyed by numeric string matching ActorRole ordinals
// =============================================================================

const ROLE_DESCRIPTIONS: Record<string, string> = {
  "1": "Mines raw minerals from the earth",
  "2": "Refines raw ore into pure metal",
  "3": "Produces components from refined metal",
  "4": "Assembles final electronic product",
  "5": "Moves finished products to market",
  "6": "Issues compliance certificates (RMI, ITSCI)",
  "7": "Verifies and reviews existing records",
};

// =============================================================================
// Zod schema
// Role validated as a number string that parses to [1, 7]. We keep the form
// value as a numeric string to match what base-ui Select emits.
// =============================================================================

const registrationSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters"),
  roleStr: z
    .string()
    .refine(
      (v) => {
        const n = parseInt(v, 10);
        return !isNaN(n) && n >= 1 && n <= 7;
      },
      { message: "Please select a valid role" }
    ),
  location: z
    .string()
    .min(2, "Location must be at least 2 characters")
    .max(200, "Location must be less than 200 characters"),
});

type RegistrationFormState = z.infer<typeof registrationSchema>;

// =============================================================================
// Error parsing helper
// =============================================================================

function parseContractError(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Unknown error occurred";
}

// =============================================================================
// Component
// =============================================================================

export function ActorRegistrationForm({ onSuccess }: ActorRegistrationFormProps) {
  const { signer } = useWallet();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<RegistrationFormState>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      name: "",
      roleStr: "",
      location: "",
    },
  });

  const selectedRoleStr = watch("roleStr");

  async function onSubmit(values: RegistrationFormState) {
    if (!signer) {
      toast.error("Please connect your wallet first");
      return;
    }

    setIsSubmitting(true);
    try {
      // Parse validated role string to numeric ActorRole
      // ActorRole.Extractor = 1 … ActorRole.Auditor = 7
      const role = parseInt(values.roleStr, 10) as ActorRole;
      await registerActor(signer, values.name, role, values.location);
      toast.success("Registration submitted. Awaiting admin approval.");
      onSuccess();
    } catch (err) {
      const message = parseContractError(err);
      if (message.includes("ActorAlreadyRegistered")) {
        toast.error("This wallet is already registered");
      } else {
        toast.error("Registration failed: " + message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-lg mx-auto shadow-lg">
      <CardHeader className="border-b">
        <CardTitle className="text-xl font-semibold">
          Register as an Actor
        </CardTitle>
        <CardDescription>
          Your registration requires admin approval before you can participate
          in the supply chain
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-6">
        <form
          onSubmit={(e) => {
            void handleSubmit(onSubmit)(e);
          }}
          className="space-y-5"
          noValidate
        >
          {/* Field 1 — Organization Name */}
          <div className="space-y-1.5">
            <Label htmlFor="actor-name">Organization Name</Label>
            <Input
              id="actor-name"
              type="text"
              placeholder="e.g. Kolwezi Mining Co."
              aria-invalid={errors.name ? "true" : undefined}
              {...register("name")}
            />
            {errors.name && (
              <p className="text-sm text-destructive" role="alert">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Field 2 — Actor Role */}
          <div className="space-y-1.5">
            <Label htmlFor="actor-role">Actor Role</Label>
            <Controller
              name="roleStr"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value || null}
                  onValueChange={(value) => {
                    field.onChange(value ?? "");
                  }}
                >
                  <SelectTrigger
                    id="actor-role"
                    className="w-full"
                    aria-invalid={errors.roleStr ? "true" : undefined}
                  >
                    <SelectValue placeholder="Select a role">
                      {selectedRoleStr
                        ? (ActorRoleLabel[parseInt(selectedRoleStr, 10) as ActorRole] ?? selectedRoleStr)
                        : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {/* ActorRole ordinals 1–7 with labels from ActorRoleLabel */}
                    {/* ActorRole.None (0) is excluded */}
                    {(
                      [
                        [1, ActorRoleLabel[1 as ActorRole]],
                        [2, ActorRoleLabel[2 as ActorRole]],
                        [3, ActorRoleLabel[3 as ActorRole]],
                        [4, ActorRoleLabel[4 as ActorRole]],
                        [5, ActorRoleLabel[5 as ActorRole]],
                        [6, ActorRoleLabel[6 as ActorRole]],
                        [7, ActorRoleLabel[7 as ActorRole]],
                      ] as [number, string][]
                    ).map(([ordinal, label]) => (
                      <SelectItem key={ordinal} value={String(ordinal)}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {selectedRoleStr && ROLE_DESCRIPTIONS[selectedRoleStr] && (
              <p className="text-xs text-muted-foreground">
                {ROLE_DESCRIPTIONS[selectedRoleStr]}
              </p>
            )}
            {errors.roleStr && (
              <p className="text-sm text-destructive" role="alert">
                {errors.roleStr.message}
              </p>
            )}
          </div>

          {/* Field 3 — Location */}
          <div className="space-y-1.5">
            <Label htmlFor="actor-location">Location</Label>
            <Input
              id="actor-location"
              type="text"
              placeholder="e.g. Kolwezi, Democratic Republic of Congo"
              aria-invalid={errors.location ? "true" : undefined}
              {...register("location")}
            />
            {errors.location && (
              <p className="text-sm text-destructive" role="alert">
                {errors.location.message}
              </p>
            )}
          </div>

          {/* Submit */}
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Registration"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
