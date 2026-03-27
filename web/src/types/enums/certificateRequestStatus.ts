/**
 * web/src/types/enums/certificateRequestStatus.ts
 *
 * Off-chain status for certificate requests stored in MongoDB.
 * Not derived from the smart contract ABI — this is a UI/backend-only enum.
 */

export const enum CertificateRequestStatus {
  Pending = 0,
  Approved = 1,
  Rejected = 2,
}
