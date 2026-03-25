/**
 * web/src/lib/pinata.ts
 *
 * Server-side IPFS upload via Pinata REST API.
 *
 * IMPORTANT: This module uses PINATA_API_KEY and PINATA_SECRET_KEY — both are
 * server-only env vars (no NEXT_PUBLIC_ prefix). Never import this file from
 * a client component.
 *
 * Implementation uses raw fetch against:
 *   https://api.pinata.cloud/pinning/pinFileToIPFS
 * No Pinata SDK package is used — raw fetch only (project constraint).
 */

/**
 * Uploads a file to IPFS via Pinata and returns its CID URI.
 *
 * @param file  The File object to upload
 * @param name  Human-readable name stored in Pinata metadata
 * @returns     "ipfs://CID" string (e.g. "ipfs://QmXyz...")
 * @throws      Error if the upload fails or credentials are missing
 */
export async function uploadToPinata(file: File, name: string): Promise<string> {
  const apiKey = process.env.PINATA_API_KEY;
  const secretKey = process.env.PINATA_SECRET_KEY;

  if (!apiKey || !secretKey) {
    throw new Error(
      "Pinata credentials are missing. Set PINATA_API_KEY and PINATA_SECRET_KEY in .env.local."
    );
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append(
    "pinataMetadata",
    JSON.stringify({ name })
  );

  // Do NOT set Content-Type header — fetch sets it automatically with the
  // correct multipart boundary when the body is a FormData instance.
  const response = await fetch(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    {
      method: "POST",
      headers: {
        pinata_api_key: apiKey,
        pinata_secret_api_key: secretKey,
      },
      body: formData,
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Pinata upload failed (HTTP ${response.status}): ${errorText}`
    );
  }

  const data = (await response.json()) as { IpfsHash: string };

  if (!data.IpfsHash) {
    throw new Error("Pinata response did not include IpfsHash.");
  }

  return `ipfs://${data.IpfsHash}`;
}
