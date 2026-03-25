"use client";

/**
 * web/src/app/certificates/page.tsx
 *
 * Lists all certificates attached to materials owned by the connected wallet.
 *
 * Data source: GET /api/certificates?owner={address}
 *
 * Render states:
 *   1. Not connected  → ConnectWallet prompt
 *   2. Loading        → skeleton cards
 *   3. Empty          → empty state message
 *   4. Error          → error alert
 *   5. Loaded         → grid of CertificateCard components
 */

import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { useWallet } from "@/hooks/useWallet";
import type { IMongoCertificate } from "@/types";


// ---------------------------------------------------------------------------
// Skeleton placeholder
// ---------------------------------------------------------------------------

function CertificateCardSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-7 w-28" />
      </div>
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-2 gap-3 pt-1">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-7 w-24" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function CertificatesPage() {
  const { address, isConnected } = useWallet();

  const [certificates, setCertificates] = useState<IMongoCertificate[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCertificates = useCallback(async () => {
    if (!address) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/certificates?owner=${encodeURIComponent(address)}`
      );

      const json = (await response.json()) as {
        data: IMongoCertificate[] | null;
        error: string | null;
      };

      if (!response.ok || json.error) {
        throw new Error(json.error ?? "Failed to load certificates");
      }

      setCertificates(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load certificates");
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  // Fetch on mount and when wallet address changes
  useEffect(() => {
    if (isConnected && address) {
      void fetchCertificates();
    }
  }, [isConnected, address, fetchCertificates]);

  // ---------------------------------------------------------------------------
  // Render: not connected
  // ---------------------------------------------------------------------------

  if (!isConnected) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-8">
        <PageHeader
          title="Certificates"
          description="View all compliance certificates for your materials."
        />
        <div className="mt-8">
          <ConnectWallet />
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render: connected
  // ---------------------------------------------------------------------------

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <PageHeader
        title="Certificates"
        description="Compliance certificates attached to your materials."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchCertificates()}
            disabled={isLoading}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {/* Error */}
      {error && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Skeleton loading */}
      {isLoading && !error && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <CertificateCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && certificates.length === 0 && (
        <div className="mt-16 flex flex-col items-center gap-3 text-center text-muted-foreground">
          <ShieldCheck className="h-12 w-12 opacity-20" />
          <p className="text-lg font-medium">No certificates found</p>
          <p className="text-sm">
            Certificates will appear here once issued on-chain for your
            materials.
          </p>
        </div>
      )}

      {/* Certificate grid */}
      {!isLoading && certificates.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {certificates.map((cert) => (
            <CertificateCard
              key={cert.id}
              certificate={cert}
              onRevoked={() => void fetchCertificates()}
            />
          ))}
        </div>
      )}
    </div>
  );
}
