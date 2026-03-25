/**
 * web/src/app/api/upload/route.ts
 *
 * POST /api/upload
 *   Receives a PDF file via FormData (field name: "file"), computes its
 *   SHA-256 hash using the Web Crypto API, uploads it to IPFS via Pinata,
 *   and returns the IPFS CID and document hash.
 *
 * Request body: multipart/form-data with field "file" (application/pdf)
 *
 * Returns ApiResponse<{ cid: string; documentHash: string }>
 *
 * Environment variables required (server-side only — no NEXT_PUBLIC_ prefix):
 *   PINATA_API_KEY
 *   PINATA_SECRET_KEY
 */

import { NextRequest, NextResponse } from "next/server";
import { uploadToPinata } from "@/lib/pinata";
import type { ApiResponse } from "@/types";

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<{ cid: string; documentHash: string }>>> {
  try {
    // -----------------------------------------------------------------------
    // STEP 1 — Extract and validate file from FormData
    // -----------------------------------------------------------------------

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { data: null, error: 'Missing required form field "file"' },
        { status: 400 }
      );
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        {
          data: null,
          error: `Invalid file type "${file.type}". Only application/pdf is accepted.`,
        },
        { status: 400 }
      );
    }

    // -----------------------------------------------------------------------
    // STEP 2 — Compute SHA-256 hash via Web Crypto API (server runtime)
    // -----------------------------------------------------------------------

    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const documentHash = hashArray
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    // -----------------------------------------------------------------------
    // STEP 3 — Upload to Pinata via raw fetch (no SDK)
    // -----------------------------------------------------------------------

    const cid = await uploadToPinata(file, file.name);

    // -----------------------------------------------------------------------
    // STEP 4 — Return response
    // -----------------------------------------------------------------------

    return NextResponse.json({
      data: { cid, documentHash },
      error: null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to upload document to IPFS";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
