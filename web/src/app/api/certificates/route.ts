/**
 * web/src/app/api/certificates/route.ts
 *
 * GET /api/certificates
 *   Returns certificates from MongoDB, with optional query param filtering.
 *
 * Query params:
 *   ?materialId=1    filter by on-chain material ID (decimal string)
 *   ?owner=0x...     filter by material creator address — performs a two-step
 *                    lookup: Material.creator → Certificate.materialId
 *   ?status=0        filter by CertificateStatus enum ordinal (0=Valid, 1=Expired, 2=Revoked)
 *   ?type=5          filter by CertificateType enum ordinal (5=RMI, 6=ITSCI)
 *
 * There is deliberately no write handler: certificates reach MongoDB only through
 * /api/sync, which reads them from the contract.
 *
 * Returns ApiResponse<IMongoCertificate[]>
 */

import { NextRequest, NextResponse } from "next/server";
import { addressPattern } from "@/lib/addressPattern";
import { connectToDatabase } from "@/lib/mongodb";
import { CertificateModel, MaterialModel } from "@/models";
import type { ApiResponse, IMongoCertificate } from "@/types";

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoCertificate[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;

    const query: Record<string, unknown> = {};

    // ------------------------------------------------------------------
    // ?owner= filter — resolve to a set of materialIds via Material lookup
    // ------------------------------------------------------------------
    const owner = searchParams.get("owner");
    if (owner) {
      // Case-insensitive address match using a regex
      const ownerRegex = addressPattern(owner);
      const materials = await MaterialModel.find(
        { creator: { $regex: ownerRegex } },
        { id: 1, _id: 0 }
      ).lean<{ id: string }[]>();

      const materialIds = materials.map((m) => m.id);

      if (materialIds.length === 0) {
        // Owner has no materials → no certificates can exist
        return NextResponse.json({ data: [], error: null });
      }

      query.materialId = { $in: materialIds };
    }

    // ------------------------------------------------------------------
    // ?materialId= filter (overrides the $in produced by ?owner= when both
    // are provided — direct materialId is more specific)
    // ------------------------------------------------------------------
    const materialId = searchParams.get("materialId");
    if (materialId) {
      query.materialId = materialId;
    }

    const status = searchParams.get("status");
    if (status !== null) {
      const statusNum = parseInt(status, 10);
      if (!isNaN(statusNum)) {
        query.status = statusNum;
      }
    }

    const type = searchParams.get("type");
    if (type !== null) {
      const typeNum = parseInt(type, 10);
      if (!isNaN(typeNum)) {
        query.certificateType = typeNum;
      }
    }

    const certificates = await CertificateModel.find(query)
      .sort({ blockNumber: 1 })
      .lean<IMongoCertificate[]>();

    return NextResponse.json({ data: certificates, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch certificates";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
