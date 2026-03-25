/**
 * web/src/lib/hash.ts
 *
 * Browser-native SHA-256 hashing using the Web Crypto API.
 * No external library needed — crypto.subtle is available in all modern browsers
 * and in the Next.js edge/server runtime.
 *
 * Usage:
 *   const hex = await hashFile(file);   // "a3f9...bc12" (64 hex chars, no "0x")
 */

/**
 * Computes the SHA-256 digest of a File object.
 *
 * @param file  The File to hash (e.g. a PDF picked from a file input)
 * @returns     Lowercase hex string, 64 characters, no "0x" prefix
 */
export async function hashFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
