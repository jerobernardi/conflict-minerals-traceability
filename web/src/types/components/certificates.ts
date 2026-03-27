/**
 * web/src/types/components/certificates.ts
 *
 * Prop interfaces for all certificate-domain UI components.
 * Re-exported from "@/types" via index.ts.
 *
 * Note: imports from "@/types" are type-only (erased at compile time).
 */

import type { IMongoCertificate, IMongoCertificateRequest } from "@/types";

/**
 * Props for the IssueCertificateForm component.
 * Chains: PDF hash → Pinata upload → on-chain issueCertificate().
 * Only shown to actors with isCertifiedIssuer = true.
 */
export interface IssueCertificateFormProps {
  /** On-chain material ID the certificate will be attached to */
  materialId: bigint;
  /** Called after successful on-chain confirmation, optionally with the new certificate ID */
  onSuccess: (certificateId?: string) => void;
}

/**
 * Props for the CertificateCard component.
 * Displays certificate metadata, status badge, and a gateway link if valid.
 */
export interface CertificateCardProps {
  /** MongoDB-serialized certificate document */
  certificate: IMongoCertificate;
  /** Optional callback invoked after a successful revocation */
  onRevoked?: () => void;
}

/**
 * Props for the RevokeCertificateButton component.
 * Only renders when the connected wallet matches issuerAddress.
 */
export interface RevokeCertificateButtonProps {
  /** On-chain certificate ID (bigint from decimal string conversion) */
  certificateId: bigint;
  /** Wallet address of the original certificate issuer — used for ownership check */
  issuerAddress: string;
  /** Called after successful on-chain revocation confirmation */
  onSuccess: () => void;
}

/**
 * Props for the RequestCertificateForm component.
 * Allows an actor to submit a certificate request to the off-chain queue.
 */
export interface RequestCertificateFormProps {
  /** On-chain material ID (decimal string) the certificate request is for */
  materialId: string;
  /** Called after the request is successfully submitted to the API */
  onSuccess: () => void;
}

/**
 * Props for the CertificateRequestCard component.
 * Displays a certificate request with its status and metadata.
 */
export interface CertificateRequestCardProps {
  /** MongoDB certificate request document */
  request: IMongoCertificateRequest;
  /** Optional callback invoked after an approve/reject action completes */
  onAction?: () => void;
}

/**
 * Props for the ReviewCertificateRequestDialog component.
 * Used by Certifiers to approve or reject pending certificate requests.
 */
export interface ReviewCertificateRequestDialogProps {
  /** The certificate request being reviewed */
  request: IMongoCertificateRequest;
  /** Whether the dialog is open */
  open: boolean;
  /** Callback to control dialog visibility */
  onOpenChange: (open: boolean) => void;
  /** Called after successful approval or rejection */
  onSuccess: () => void;
}
