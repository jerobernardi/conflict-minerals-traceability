/**
 * web/src/lib/addressPattern.ts
 *
 * Case-insensitive exact-match pattern for addresses stored in MongoDB.
 *
 * Addresses reach the API routes as untrusted query params, so every regex
 * metacharacter is escaped: without this, `?address=.*` matches every document
 * and a crafted pattern can keep the database busy.
 */

export function addressPattern(address: string): RegExp {
  const escaped = address.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}$`, "i");
}
