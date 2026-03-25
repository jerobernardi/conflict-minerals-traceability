/**
 * web/src/types/components/certificates.ts
 *
 * Prop interfaces for all certificate-domain UI components.
 * Re-exported from "@/types" via index.ts.
 *
 * Note: imports from "@/types" are type-only (erased at compile time).
 */

import type { IMongoCertificate } from "@/types";

/**
 * Props for the IssueCertificateForm component.
 * Chains: PDF hash → Pinata upload → on-chain issueCertificate().
 * Only shown to actors with isCertifiedIssuer = true.
 */
export interface IssueCertificateFormProps {
  /** On-chain material ID the certificate will be attached to */
  materialId: bigint;
  /** Called after successful on-chain confirmation */
  onSuccess: () => void;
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
