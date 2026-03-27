"use client";

/**
 * web/src/app/materials/[id]/page.tsx
 *
 * Material detail page.
 * Fetches the material from /api/materials/[id] and its processes from /api/processes?materialId=...
 *
 * Render states:
 *   1. Not connected     → ConnectWallet
 *   2. Loading           → skeleton
 *   3. Not found (404)   → not-found card
 *   4. Found             → full detail layout
 *
 * Layout (two-column on lg):
 *   Left (2/3)  — ProcessTimeline
 *   Right (1/3) — Material metadata card + TransferInitiationForm (owner only)
 *
 * MaterialStatus ordinals (DECISION 7):
 *   0=Created, 1=InTransit, 2=Processing, 3=QualityCheck, 4=Finished, 5=Delivered
 */

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  Package,
  MapPin,
  Layers,
  CalendarDays,
  Hash,
  FileText,
  ExternalLink,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProcessTimeline } from "@/components/materials/ProcessTimeline";
import { TransferInitiationForm } from "@/components/materials/TransferInitiationForm";
import { RequestCertificateForm } from "@/components/certificates/RequestCertificateForm";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import type { IMongoMaterial, IMongoProcess } from "@/types";

// ---------------------------------------------------------------------------
// Status badge helpers (same as MaterialCard)
// ---------------------------------------------------------------------------

const STATUS_CLASSES: Record<number, string> = {
  0: "bg-blue-100 text-blue-700 border-blue-200",
  1: "bg-amber-100 text-amber-700 border-amber-200",
  2: "bg-orange-100 text-orange-700 border-orange-200",
  3: "bg-violet-100 text-violet-700 border-violet-200",
  4: "bg-emerald-100 text-emerald-700 border-emerald-200",
  5: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_LABELS: Record<number, string> = {
  0: "Created",
  1: "In Transit",
  2: "Processing",
  3: "Quality Check",
  4: "Finished",
  5: "Delivered",
};

function StatusBadge({ status }: { status: number }) {
  return (
    <Badge
      variant="outline"
      className={STATUS_CLASSES[status] ?? STATUS_CLASSES[0]}
    >
      {STATUS_LABELS[status] ?? "Unknown"}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function truncateAddress(address: string): string {
  if (address.length <= 12) return address;
  return address.slice(0, 6) + "..." + address.slice(-4);
}

function formatDate(timestamp: string): string {
  const ts = Number(timestamp);
  if (isNaN(ts) || ts === 0) return "—";
  return new Date(ts * 1000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-4">
              <Skeleton className="mt-1 h-3 w-3 rounded-full" />
              <div className="flex-1 space-y-1.5 pb-6">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-5 w-28 rounded-md" />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Not found state
// ---------------------------------------------------------------------------

function NotFoundCard({ id }: { id: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 flex flex-col items-center gap-6 text-center shadow-md">
        <AlertCircle className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">Material not found</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Material ID{" "}
            <span className="font-mono font-medium">#{id}</span> has not been
            indexed yet. Run{" "}
            <span className="font-mono text-xs bg-muted px-1 py-0.5 rounded">/api/sync</span>{" "}
            to index latest blockchain events.
          </p>
        </div>
        <Link
          href="/materials"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Back to Materials
        </Link>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Material metadata card
// ---------------------------------------------------------------------------

function MetadataRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <Icon
        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <span className="text-muted-foreground">{label}: </span>
        <span className="font-medium break-all">{value}</span>
      </div>
    </div>
  );
}

interface MaterialMetadataCardProps {
  material: IMongoMaterial;
  address: string | null;
  role: number;
  onTransferSuccess: () => void;
}

function MaterialMetadataCard({
  material,
  address,
  role,
  onTransferSuccess,
}: MaterialMetadataCardProps) {
  const isOwner =
    address &&
    material.creator.toLowerCase() === address.toLowerCase();

  // Show "Request Certificate" for owners with supply-chain roles (1–5, 7)
  // ActorRole.Certifier = 6 — Certifiers issue directly, not via requests
  // ActorRole.None = 0 — unregistered actors cannot request
  const canRequestCertificate =
    isOwner && role >= 1 && role <= 7 && role !== 6;

  const [certDialogOpen, setCertDialogOpen] = useState(false);

  return (
    <Card>
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base font-semibold">Details</CardTitle>
        <StatusBadge status={material.status} />
      </CardHeader>
      <CardContent className="space-y-3">
        <MetadataRow
          icon={Package}
          label="Mineral type"
          value={material.mineralType}
        />

        {material.parentIds.length === 0 ? (
          <MetadataRow
            icon={MapPin}
            label="Origin"
            value={material.origin}
          />
        ) : (
          <MetadataRow
            icon={Layers}
            label="Derived from"
            value={
              <span>
                {material.parentIds.map((pid, i) => (
                  <span key={pid}>
                    {i > 0 && ", "}
                    <Link
                      href={`/materials/${pid}`}
                      className="underline underline-offset-2 hover:text-primary"
                    >
                      #{pid}
                    </Link>
                  </span>
                ))}
              </span>
            }
          />
        )}

        <MetadataRow
          icon={Package}
          label="Quantity"
          value={`${material.quantity} ${material.unit}`}
        />

        <MetadataRow
          icon={Hash}
          label="Creator"
          value={
            <span className="font-mono">{truncateAddress(material.creator)}</span>
          }
        />

        <MetadataRow
          icon={CalendarDays}
          label="Created"
          value={formatDate(material.dateCreated)}
        />

        {material.certificateIds.length > 0 && (
          <MetadataRow
            icon={FileText}
            label="Certificates"
            value={`${material.certificateIds.length} attached`}
          />
        )}

        {/* Trace link */}
        <Separator className="my-1" />
        <Link
          href={`/trace/${material.id}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
        >
          <ExternalLink className="mr-2 h-4 w-4" />
          View trace graph
        </Link>

        {/* Request Certificate — owner only, non-Certifier roles */}
        {canRequestCertificate && (
          <>
            <Separator className="my-1" />
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setCertDialogOpen(true)}
            >
              <ShieldCheck className="mr-2 h-4 w-4" />
              Request Certificate
            </Button>

            <Dialog
              open={certDialogOpen}
              onOpenChange={setCertDialogOpen}
            >
              <DialogContent className="max-w-md sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Request Certificate</DialogTitle>
                  <DialogDescription>
                    Submit a certificate request for Material #{material.id}.
                    A Certifier will review your request.
                  </DialogDescription>
                </DialogHeader>
                <RequestCertificateForm
                  materialId={material.id}
                  onSuccess={() => {
                    setCertDialogOpen(false);
                    toast.success("Certificate request submitted!");
                  }}
                />
              </DialogContent>
            </Dialog>
          </>
        )}

        {/* Transfer form — owner only */}
        {isOwner && (
          <>
            <Separator className="my-1" />
            <TransferInitiationForm
              material={material}
              onSuccess={onTransferSuccess}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Detail content
// ---------------------------------------------------------------------------

interface DetailContentProps {
  id: string;
  address: string | null;
  role: number;
}

function DetailContent({ id, address, role }: DetailContentProps) {
  const [material, setMaterial] = useState<IMongoMaterial | null>(null);
  const [processes, setProcesses] = useState<IMongoProcess[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessesLoading, setIsProcessesLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [fetchTrigger, setFetchTrigger] = useState(0);

  // Fetch material
  useEffect(() => {
    const controller = new AbortController();

    async function fetchMaterial() {
      setIsLoading(true);
      setNotFound(false);
      try {
        const res = await fetch(`/api/materials/${id}`, {
          signal: controller.signal,
        });
        if (res.status === 404) {
          setNotFound(true);
          setMaterial(null);
          return;
        }
        const json = (await res.json()) as
          | { data: IMongoMaterial; error: null }
          | { data: null; error: string };

        if (json.error) throw new Error(json.error);
        setMaterial(json.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setNotFound(true);
      } finally {
        setIsLoading(false);
      }
    }

    void fetchMaterial();
    return () => controller.abort();
  }, [id, fetchTrigger]);

  // Fetch processes after material is loaded
  useEffect(() => {
    if (!material) return;

    const controller = new AbortController();

    async function fetchProcesses() {
      setIsProcessesLoading(true);
      try {
        const res = await fetch(`/api/processes?materialId=${id}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as
          | { data: IMongoProcess[]; error: null }
          | { data: null; error: string };

        if (json.error) throw new Error(json.error);
        setProcesses(json.data ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        // Non-critical — timeline shows empty state
        setProcesses([]);
      } finally {
        setIsProcessesLoading(false);
      }
    }

    void fetchProcesses();
    return () => controller.abort();
  }, [id, material]);

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (notFound || !material) {
    return <NotFoundCard id={id} />;
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <PageHeader
        title={`Material #${material.id}`}
        description={`${material.mineralType}${material.origin ? ` — ${material.origin}` : ""}`}
        action={
          <Link
            href="/materials"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Back to list
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Process timeline */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                Process history
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ProcessTimeline
                processes={processes}
                isLoading={isProcessesLoading}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right: Metadata + Transfer */}
        <div>
          <MaterialMetadataCard
            material={material}
            address={address}
            role={role}
            onTransferSuccess={() => setFetchTrigger((t) => t + 1)}
          />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page export
// ---------------------------------------------------------------------------

export default function MaterialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { address, isConnected } = useWallet();
  const { role } = useActorRole();

  if (!isConnected) {
    return <ConnectWallet />;
  }

  return <DetailContent id={id} address={address} role={role} />;
}
