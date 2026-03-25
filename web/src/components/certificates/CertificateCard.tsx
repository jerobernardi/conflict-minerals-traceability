"use client";

/**
 * web/src/components/certificates/CertificateCard.tsx
 *
 * Displays the metadata for a single certificate:
 *   - Type badge (Origin, RMI, ITSCI, …)
 *   - Issuer organisation name
 *   - Issued and expiry dates (formatted)
 *   - Status badge (Valid / Expired / Revoked)
 *   - "View Document" link when status is Valid and ipfsCID is available
 *   - RevokeCertificateButton when status is Valid (owner check inside that component)
 */

import { ExternalLink, FileText, ShieldCheck, ShieldX, Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RevokeCertificateButton } from "./RevokeCertificateButton";
import type { CertificateCardProps } from "@/types";

// ---------------------------------------------------------------------------
// Label maps (numeric literals — DECISION 7: no const enum at runtime)
// CertificateType: 0=Origin 1=Quality 2=Sustainability 3=ISO9001 4=ISO14001 5=RMI 6=ITSCI 7=ConflictFree
// CertificateStatus: 0=Valid 1=Expired 2=Revoked
// ---------------------------------------------------------------------------

const CERT_TYPE_LABEL: Record<number, string> = {
  0: "Origin",
  1: "Quality",
  2: "Sustainability",
  3: "ISO 9001",
  4: "ISO 14001",
  5: "RMI",
  6: "ITSCI",
  7: "Conflict Free",
};

const STATUS_LABEL: Record<number, string> = {
  0: "Valid",
  1: "Expired",
  2: "Revoked",
};

const STATUS_CLASS: Record<number, string> = {
  0: "bg-green-100 text-green-700 border-green-200",
  1: "bg-gray-100 text-gray-600 border-gray-200",
  2: "bg-red-100 text-red-700 border-red-200",
};

function StatusIcon({ status }: { status: number }) {
  if (status === 0) return <ShieldCheck className="h-3.5 w-3.5" />;
  if (status === 2) return <ShieldX className="h-3.5 w-3.5" />;
  return <Clock className="h-3.5 w-3.5" />;
}

function formatUnixDate(decimal: string): string {
  const ts = parseInt(decimal, 10);
  if (isNaN(ts) || ts === 0) return "—";
  return new Date(ts * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function buildGatewayUrl(ipfsCID: string): string {
  const gateway =
    process.env.NEXT_PUBLIC_PINATA_GATEWAY ?? "https://gateway.pinata.cloud";
  // ipfsCID = "ipfs://QmXyz..." → gateway + "/ipfs/QmXyz..."
  return ipfsCID.replace(/^ipfs:\/\//, `${gateway}/ipfs/`);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CertificateCard({ certificate, onRevoked }: CertificateCardProps) {
  const {
    id,
    certificateType,
    issuer,
    issuerAddress,
    issuedDate,
    expiryDate,
    status,
    ipfsCID,
  } = certificate;

  const isValid = status === 0; // CertificateStatus.Valid = 0
  const hasDocument = ipfsCID && ipfsCID !== "";
  const gatewayUrl = hasDocument ? buildGatewayUrl(ipfsCID) : null;

  const handleRevoked = () => {
    onRevoked?.();
  };

  return (
    <Card className="relative">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Type badge */}
            <Badge variant="outline" className="font-medium">
              {CERT_TYPE_LABEL[certificateType] ?? `Type ${certificateType}`}
            </Badge>

            {/* Status badge */}
            <Badge
              variant="outline"
              className={`flex items-center gap-1 ${STATUS_CLASS[status] ?? ""}`}
            >
              <StatusIcon status={status} />
              {STATUS_LABEL[status] ?? "Unknown"}
            </Badge>
          </div>

          {/* View document button */}
          {isValid && gatewayUrl && (
            <a
              href={gatewayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-7 shrink-0 text-xs"
              )}
            >
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              View Document
              <ExternalLink className="ml-1 h-3 w-3" />
            </a>
          )}
        </div>
        <CardTitle className="mt-1 text-base font-semibold">{issuer}</CardTitle>
      </CardHeader>

      <CardContent className="space-y-2 text-sm">
        {/* Dates */}
        <div className="grid grid-cols-2 gap-3 text-muted-foreground">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide">Issued</p>
            <p className="text-foreground">{formatUnixDate(issuedDate)}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide">Expires</p>
            <p className="text-foreground">{formatUnixDate(expiryDate)}</p>
          </div>
        </div>

        {/* Issuer address */}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Issuer Address
          </p>
          <p className="break-all font-mono text-xs text-foreground">
            {issuerAddress}
          </p>
        </div>

        {/* Certificate ID */}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Certificate ID
          </p>
          <p className="font-mono text-xs text-foreground">#{id}</p>
        </div>

        {/* Revoke action — only shown when valid; ownership check is inside */}
        {isValid && (
          <div className="pt-1">
            <RevokeCertificateButton
              certificateId={BigInt(id)}
              issuerAddress={issuerAddress}
              onSuccess={handleRevoked}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
