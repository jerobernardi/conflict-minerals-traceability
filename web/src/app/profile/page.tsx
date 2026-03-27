"use client";

/**
 * web/src/app/profile/page.tsx
 *
 * Actor profile page — shows the connected actor's identity, material portfolio,
 * and activity summary.
 *
 * Render states (same pattern as materials/page.tsx):
 *   1. Not connected         → ConnectWallet prompt
 *   2. Profile loading       → skeleton
 *   3. Connected + loaded    → full page
 *
 * ActorRole numeric literals (DECISION 7 — const enum erased at compile time):
 *   0=None, 1=Extractor, 2=Smelter, 3=Manufacturer, 4=OEM,
 *   5=Distributor, 6=Certifier, 7=Auditor
 *
 * MaterialStatus numeric literals:
 *   0=Created, 1=InTransit, 2=Processing, 3=QualityCheck, 4=Finished, 5=Delivered
 */

import Link from "next/link";
import { UserX, Award, ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { useWallet } from "@/hooks/useWallet";
import { useProfile } from "@/hooks/useProfile";
import { truncateAddress } from "@/lib/utils";
import type { IMongoMaterial, IMongoActor } from "@/types";

// ---------------------------------------------------------------------------
// Role label map — numeric literals to avoid const enum erasure (DECISION 7)
// ---------------------------------------------------------------------------

const ROLE_LABELS: Record<number, string> = {
  0: "None",
  1: "Extractor",
  2: "Smelter",
  3: "Manufacturer",
  4: "OEM",
  5: "Distributor",
  6: "Certifier",
  7: "Auditor",
};

// MaterialStatus numeric literals
const STATUS_LABELS: Record<number, string> = {
  0: "Created",
  1: "In Transit",
  2: "Processing",
  3: "Quality Check",
  4: "Finished",
  5: "Delivered",
};

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function ProfilePageSkeleton() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 space-y-6">
      <Skeleton className="h-8 w-32" />
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-32" />
        </CardContent>
      </Card>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Actor card
// ---------------------------------------------------------------------------

interface ActorCardProps {
  address: string;
  actor: IMongoActor | null;
}

function ActorCard({ address, actor }: ActorCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Actor Identity</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {/* Address with tooltip */}
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground w-28 shrink-0">Address</span>
          <Tooltip>
            <TooltipTrigger>
              <span className="font-mono cursor-default">
                {truncateAddress(address)}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              <span className="font-mono text-xs">{address}</span>
            </TooltipContent>
          </Tooltip>
        </div>

        {actor ? (
          <>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground w-28 shrink-0">Name</span>
              <span className="font-medium">{actor.name}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-muted-foreground w-28 shrink-0">Role</span>
              <Badge variant="secondary">
                {ROLE_LABELS[actor.role as number] ?? "Unknown"}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-muted-foreground w-28 shrink-0">Location</span>
              <span>{actor.location}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-muted-foreground w-28 shrink-0">Status</span>
              <Badge variant={actor.isActive ? "default" : "outline"}>
                {actor.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>

            {actor.isCertifiedIssuer && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground w-28 shrink-0" />
                <Badge variant="default" className="gap-1">
                  <Award className="h-3 w-3" aria-hidden="true" />
                  Certified Issuer
                </Badge>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-3 pt-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <UserX className="h-4 w-4" aria-hidden="true" />
              <span>Not registered on the platform</span>
            </div>
            <Link
              href="/admin/actors"
              className="inline-flex w-fit items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              Request registration
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Material table row
// ---------------------------------------------------------------------------

interface MaterialRowProps {
  material: IMongoMaterial;
}

function MaterialRow({ material }: MaterialRowProps) {
  const statusLabel = STATUS_LABELS[material.status as number] ?? String(material.status);

  return (
    <TableRow>
      <TableCell>
        <Link
          href={`/materials/${material.id}`}
          className="font-mono text-xs text-primary hover:underline"
        >
          #{material.id}
        </Link>
      </TableCell>
      <TableCell>{material.mineralType}</TableCell>
      <TableCell>{material.origin}</TableCell>
      <TableCell>
        {material.quantity} {material.unit}
      </TableCell>
      <TableCell>
        <Badge variant="outline">{statusLabel}</Badge>
      </TableCell>
    </TableRow>
  );
}

// ---------------------------------------------------------------------------
// Material table
// ---------------------------------------------------------------------------

interface MaterialTableProps {
  materials: IMongoMaterial[];
  emptyMessage: string;
}

function MaterialTable({ materials, emptyMessage }: MaterialTableProps) {
  if (materials.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ID</TableHead>
          <TableHead>Mineral Type</TableHead>
          <TableHead>Origin</TableHead>
          <TableHead>Quantity</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {materials.map((m) => (
          <MaterialRow key={m.id} material={m} />
        ))}
      </TableBody>
    </Table>
  );
}

// ---------------------------------------------------------------------------
// Activity summary
// ---------------------------------------------------------------------------

interface ActivitySummaryProps {
  totalCertificates: number;
  totalProcesses: number;
}

function ActivitySummary({ totalCertificates, totalProcesses }: ActivitySummaryProps) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-2">
      <Card>
        <CardContent className="flex items-center gap-3 pt-5">
          <Award className="h-6 w-6 text-muted-foreground shrink-0" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold">{totalCertificates}</p>
            <p className="text-xs text-muted-foreground">Certificates issued</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-center gap-3 pt-5">
          <ClipboardList className="h-6 w-6 text-muted-foreground shrink-0" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold">{totalProcesses}</p>
            <p className="text-xs text-muted-foreground">Processes recorded</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page export
// ---------------------------------------------------------------------------

export default function ProfilePage() {
  const { address, isConnected } = useWallet();
  const { data, loading } = useProfile(address);

  if (!isConnected) {
    return <ConnectWallet />;
  }

  if (loading || !data) {
    return <ProfilePageSkeleton />;
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Profile</h1>

      {/* Section 1 — Actor identity */}
      <ActorCard address={address ?? ""} actor={data.actor} />

      {/* Section 2 — Material portfolio */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Material Portfolio</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="created">
            <TabsList>
              <TabsTrigger value="created">
                Created ({data.ownedMaterials.length})
              </TabsTrigger>
              <TabsTrigger value="transferred">
                Transferred ({data.transferredMaterials.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="created" className="mt-4">
              <MaterialTable
                materials={data.ownedMaterials}
                emptyMessage="No materials yet"
              />
            </TabsContent>
            <TabsContent value="transferred" className="mt-4">
              <MaterialTable
                materials={data.transferredMaterials}
                emptyMessage="No materials yet"
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Section 3 — Activity summary */}
      <ActivitySummary
        totalCertificates={data.totalCertificates}
        totalProcesses={data.totalProcesses}
      />
    </div>
  );
}
