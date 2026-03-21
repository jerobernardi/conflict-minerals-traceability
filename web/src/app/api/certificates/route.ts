/**
 * web/src/app/api/certificates/route.ts
 *
 * GET /api/certificates
 *   Returns certificates from MongoDB, with optional query param filtering.
 *
 * Query params:
 *   ?materialId=1    filter by on-chain material ID (decimal string)
 *   ?status=0        filter by CertificateStatus enum ordinal (0=Valid, 1=Expired, 2=Revoked)
 *   ?type=5          filter by CertificateType enum ordinal (5=RMI, 6=ITSCI)
 *
 * Returns ApiResponse<IMongoCertificate[]>
 */

import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { CertificateModel } from "@/models";
import type { ApiResponse, IMongoCertificate } from "@/types";

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoCertificate[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;

    // Build filter query from provided search params
    const query: Record<string, unknown> = {};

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
