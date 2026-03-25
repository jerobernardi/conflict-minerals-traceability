"use client";

/**
 * web/src/app/materials/page.tsx
 *
 * Material list page — shows all materials owned by the connected actor.
 * Role-based "Create" dialog: Extractor → raw mineral batch form;
 * Smelter/Manufacturer/OEM → derived material form.
 *
 * Render states (same pattern as dashboard/page.tsx):
 *   1. Not connected         → ConnectWallet prompt
 *   2. Role loading          → skeleton
 *   3. Actor not registered  → not-registered prompt
 *   4. Connected + approved  → full page
 *
 * ActorRole numeric literals (DECISION 7):
 *   1=Extractor, 2=Smelter, 3=Manufacturer, 4=OEM
 */

import { useState } from "react";
import Link from "next/link";
import {
  Plus,
  RefreshCw,
  UserX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorAlert } from "@/components/shared/ErrorAlert";
import { MaterialList } from "@/components/materials/MaterialList";
import { CreateMaterialForm } from "@/components/materials/CreateMaterialForm";
import { CreateDerivedMaterialForm } from "@/components/materials/CreateDerivedMaterialForm";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { useMaterials } from "@/hooks/useMaterials";

// ---------------------------------------------------------------------------
// Role sentinels
// DECISION 7: const enum references are erased at compile time;
// use numeric literals in runtime comparisons.
//   1=Extractor, 2=Smelter, 3=Manufacturer, 4=OEM
// ---------------------------------------------------------------------------

const EXTRACTOR_ROLE = 1;
const DERIVED_ROLES = new Set([2, 3, 4]); // Smelter, Manufacturer, OEM

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function MaterialsPageSkeleton() {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Not-registered prompt
// ---------------------------------------------------------------------------

function NotRegisteredPrompt() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 flex flex-col items-center gap-6 text-center shadow-md">
        <UserX className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">Not registered</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You need to register as an actor to view or create materials.
          </p>
        </div>
        <Link
          href="/profile"
          className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          Complete registration
        </Link>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create dialog — role-conditional form
// ---------------------------------------------------------------------------

interface CreateDialogProps {
  role: number;
  onSuccess: () => void;
}

function CreateDialog({ role, onSuccess }: CreateDialogProps) {
  const [open, setOpen] = useState(false);

  function handleSuccess() {
    setOpen(false);
    onSuccess();
  }

  const isExtractor = role === EXTRACTOR_ROLE;
  const isDerivedRole = DERIVED_ROLES.has(role);

  if (!isExtractor && !isDerivedRole) return null;

  const dialogTitle = isExtractor
    ? "Create mineral batch"
    : "Create derived material";

  const buttonLabel = isExtractor
    ? "Create mineral batch"
    : "Create derived material";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            {buttonLabel}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        {isExtractor ? (
          <CreateMaterialForm onSuccess={handleSuccess} />
        ) : (
          <CreateDerivedMaterialForm onSuccess={handleSuccess} />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Page content
// ---------------------------------------------------------------------------

interface MaterialsContentProps {
  address: string;
  role: number;
}

function MaterialsContent({ address, role }: MaterialsContentProps) {
  const { materials, isLoading, error, refresh } = useMaterials(address);

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <PageHeader
        title="Materials"
        description="Track the lifecycle of mineral batches and derived materials in your supply chain."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={refresh} disabled={isLoading}>
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="ml-2 hidden sm:inline">Refresh</span>
            </Button>
            <CreateDialog role={role} onSuccess={refresh} />
          </div>
        }
      />

      {error && (
        <ErrorAlert
          title="Failed to load materials"
          message={error}
          onRetry={refresh}
        />
      )}

      <MaterialList materials={materials} isLoading={isLoading} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page export
// ---------------------------------------------------------------------------

export default function MaterialsPage() {
  const { address, isConnected } = useWallet();
  const { actor, role, isLoading: roleLoading } = useActorRole();

  if (!isConnected) {
    return <ConnectWallet />;
  }

  if (roleLoading) {
    return <MaterialsPageSkeleton />;
  }

  if (!actor) {
    return <NotRegisteredPrompt />;
  }

  return (
    <MaterialsContent
      address={address ?? ""}
      role={role}
    />
  );
}
