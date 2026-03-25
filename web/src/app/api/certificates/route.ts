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
 * POST /api/certificates
 *   Persists a certificate document to MongoDB after on-chain issueCertificate()
 *   is confirmed. The client calls this immediately post-tx so the certificates
 *   page reflects the new record without waiting for the background sync route.
 *
 *   Body: IMongoCertificate (JSON)
 *
 * Returns ApiResponse<IMongoCertificate[]> (GET) | ApiResponse<IMongoCertificate> (POST)
 */

import { NextRequest, NextResponse } from "next/server";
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
      const ownerRegex = new RegExp(`^${owner}$`, "i");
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

// ---------------------------------------------------------------------------
// POST — persist a newly confirmed certificate to MongoDB
// ---------------------------------------------------------------------------

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoCertificate>>> {
  try {
    await connectToDatabase();

    const body = (await request.json()) as IMongoCertificate;

    // Validate the minimum required fields
    if (!body.id || !body.materialId || !body.issuerAddress) {
      return NextResponse.json(
        { data: null, error: "Missing required fields: id, materialId, issuerAddress" },
        { status: 400 }
      );
    }

    // Upsert by on-chain id so re-submitting after a sync is idempotent.
    // CertificateStatus.Valid = 0 (DECISION 7: numeric literal)
    const doc = await CertificateModel.findOneAndUpdate(
      { id: body.id },
      {
        $set: {
          materialId: body.materialId,
          certificateType: body.certificateType,
          issuer: body.issuer,
          issuerAddress: body.issuerAddress,
          documentHash: body.documentHash,
          issuedDate: body.issuedDate,
          expiryDate: body.expiryDate,
          status: body.status ?? 0,
          ipfsCID: body.ipfsCID,
          blockNumber: body.blockNumber,
          transactionHash: body.transactionHash,
          indexedAt: body.indexedAt ?? new Date(),
        },
      },
      { upsert: true, new: true, lean: true }
    ) as IMongoCertificate | null;

    if (!doc) {
      return NextResponse.json(
        { data: null, error: "Failed to upsert certificate document" },
        { status: 500 }
      );
    }

    return NextResponse.json({ data: doc, error: null }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to persist certificate";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
