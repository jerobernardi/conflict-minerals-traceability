"use client";

/**
 * web/src/app/certificates/page.tsx
 *
 * Tabbed certificates page:
 *   Tab 1: "My Certificates" — on-chain certificates for materials the user owns
 *   Tab 2: "Requests" — certificate requests (filtered by role)
 *
 * For Certifiers (role === 6): Tab 2 shows all pending requests from other actors.
 * For other roles: Tab 2 shows the user's own submitted requests.
 *
 * Render states:
 *   1. Not connected  → ConnectWallet prompt
 *   2. Loading        → skeleton cards
 *   3. Empty          → empty state message
 *   4. Error          → error alert
 *   5. Loaded         → grid of cards
 */

import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, RefreshCw, FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { CertificateCard } from "@/components/certificates/CertificateCard";
import { CertificateRequestCard } from "@/components/certificates/CertificateRequestCard";
import { ReviewCertificateRequestDialog } from "@/components/certificates/ReviewCertificateRequestDialog";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { useCertificateRequests } from "@/hooks/useCertificateRequests";
import type { IMongoCertificate, IMongoCertificateRequest } from "@/types";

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

function RequestCardSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-4 w-32" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function CertificatesPage() {
  const { address, isConnected } = useWallet();
  const { role } = useActorRole();

  // --- My Certificates state ---
  const [certificates, setCertificates] = useState<IMongoCertificate[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Certificate Requests ---
  const {
    requests,
    isLoading: requestsLoading,
    error: requestsError,
    refetch: refetchRequests,
  } = useCertificateRequests(address ?? undefined, role);

  // --- Review dialog state ---
  const [reviewRequest, setReviewRequest] = useState<IMongoCertificateRequest | null>(null);

  // ActorRole.Certifier = 6
  const isCertifier = role === 6;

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
        description="Compliance certificates and certificate requests."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void fetchCertificates();
              refetchRequests();
            }}
            disabled={isLoading || requestsLoading}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading || requestsLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      <Tabs defaultValue="certificates" className="mt-6">
        <TabsList>
          <TabsTrigger value="certificates">My Certificates</TabsTrigger>
          <TabsTrigger value="requests">
            Requests
            {requests.length > 0 && (
              <span className="ml-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                {requests.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- */}
        {/* Tab 1: My Certificates                                           */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="certificates">
          {/* Error */}
          {error && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Skeleton loading */}
          {isLoading && !error && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {certificates.map((cert) => (
                <CertificateCard
                  key={cert.id}
                  certificate={cert}
                  onRevoked={() => void fetchCertificates()}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* Tab 2: Requests                                                  */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="requests">
          {/* Error */}
          {requestsError && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{requestsError}</AlertDescription>
            </Alert>
          )}

          {/* Skeleton loading */}
          {requestsLoading && !requestsError && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <RequestCardSkeleton key={i} />
              ))}
            </div>
          )}

          {/* Empty state */}
          {!requestsLoading && !requestsError && requests.length === 0 && (
            <div className="mt-16 flex flex-col items-center gap-3 text-center text-muted-foreground">
              <FileQuestion className="h-12 w-12 opacity-20" />
              <p className="text-lg font-medium">
                {isCertifier
                  ? "No pending certificate requests"
                  : "No certificate requests"}
              </p>
              <p className="text-sm">
                {isCertifier
                  ? "Pending requests from other actors will appear here for review."
                  : "You can request certificates from a material's detail page."}
              </p>
            </div>
          )}

          {/* Request cards */}
          {!requestsLoading && requests.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {requests.map((req) => (
                <CertificateRequestCard
                  key={req._id}
                  request={req}
                  onAction={() => setReviewRequest(req)}
                />
              ))}
            </div>
          )}

          {/* Hint for non-certifier actors */}
          {!isCertifier && !requestsLoading && (
            <p className="mt-4 text-xs text-muted-foreground text-center">
              To request a certificate, visit a material&apos;s detail page and click
              &quot;Request Certificate&quot;.
            </p>
          )}
        </TabsContent>
      </Tabs>

      {/* Review dialog for certifiers */}
      {reviewRequest && (
        <ReviewCertificateRequestDialog
          request={reviewRequest}
          open={reviewRequest !== null}
          onOpenChange={(open) => {
            if (!open) setReviewRequest(null);
          }}
          onSuccess={() => {
            setReviewRequest(null);
            refetchRequests();
            void fetchCertificates();
          }}
        />
      )}
    </div>
  );
}
