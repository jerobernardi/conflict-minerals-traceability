/**
 * web/src/app/api/certificate-requests/route.ts
 *
 * GET /api/certificate-requests
 *   Returns certificate requests from MongoDB, with optional query param filtering.
 *
 * Query params (all optional):
 *   ?requester=0x...     filter by requesterAddress (case-insensitive)
 *   ?status=0            filter by CertificateRequestStatus ordinal (0=Pending, 1=Approved, 2=Rejected)
 *   ?materialId=1        filter by on-chain material ID (decimal string)
 *
 * POST /api/certificate-requests
 *   Creates a new certificate request in the off-chain queue.
 *
 *   Body: { materialId, requesterAddress, certificateType, notes? }
 *
 * Returns ApiResponse<IMongoCertificateRequest[]> (GET) | ApiResponse<IMongoCertificateRequest> (POST)
 */

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { addressPattern } from "@/lib/addressPattern";
import { connectToDatabase } from "@/lib/mongodb";
import { CertificateRequestModel } from "@/models";
import type { ApiResponse, IMongoCertificateRequest } from "@/types";

// ---------------------------------------------------------------------------
// Request body type for POST
// ---------------------------------------------------------------------------

interface CreateCertificateRequestBody {
  materialId: string;
  requesterAddress: string;
  certificateType: number;
  notes?: string;
}

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoCertificateRequest[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;

    const query: Record<string, unknown> = {};

    // ?requester= filter (case-insensitive address match)
    const requester = searchParams.get("requester");
    if (requester) {
      query.requesterAddress = { $regex: addressPattern(requester) };
    }

    // ?status= filter
    const status = searchParams.get("status");
    if (status !== null) {
      const statusNum = parseInt(status, 10);
      if (!isNaN(statusNum)) {
        query.status = statusNum;
      }
    }

    // ?materialId= filter
    const materialId = searchParams.get("materialId");
    if (materialId) {
      query.materialId = materialId;
    }

    const requests = await CertificateRequestModel.find(query)
      .sort({ createdAt: -1 })
      .lean<IMongoCertificateRequest[]>();

    return NextResponse.json({ data: requests, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch certificate requests";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST — create a new certificate request
// ---------------------------------------------------------------------------

export async function POST(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoCertificateRequest>>> {
  try {
    await connectToDatabase();

    const body = (await request.json()) as CreateCertificateRequestBody;

    // Validate required fields
    if (!body.materialId || !body.requesterAddress || body.certificateType === undefined) {
      return NextResponse.json(
        { data: null, error: "Missing required fields: materialId, requesterAddress, certificateType" },
        { status: 400 }
      );
    }

    // The body is untrusted JSON: reject objects such as { "$ne": null } before
    // any of these values reaches a MongoDB query.
    if (
      typeof body.materialId !== "string" ||
      !/^\d+$/.test(body.materialId) ||
      !ethers.isAddress(body.requesterAddress) ||
      (body.notes !== undefined && typeof body.notes !== "string")
    ) {
      return NextResponse.json(
        { data: null, error: "Invalid materialId, requesterAddress or notes" },
        { status: 400 }
      );
    }

    // Validate certificateType is in range 0–7 (CertificateType enum)
    if (
      typeof body.certificateType !== "number" ||
      body.certificateType < 0 ||
      body.certificateType > 7 ||
      !Number.isInteger(body.certificateType)
    ) {
      return NextResponse.json(
        { data: null, error: "certificateType must be an integer between 0 and 7" },
        { status: 400 }
      );
    }

    // Check for duplicate pending request for same (materialId, requesterAddress, certificateType)
    // CertificateRequestStatus.Pending = 0
    const existing = await CertificateRequestModel.findOne({
      materialId: body.materialId,
      requesterAddress: { $regex: addressPattern(body.requesterAddress) },
      certificateType: body.certificateType,
      status: 0, // CertificateRequestStatus.Pending = 0
    }).lean();

    if (existing) {
      return NextResponse.json(
        {
          data: null,
          error: "A pending certificate request already exists for this material, requester, and certificate type",
        },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const doc = await CertificateRequestModel.create({
      materialId: body.materialId,
      requesterAddress: body.requesterAddress.toLowerCase(),
      certificateType: body.certificateType,
      notes: body.notes ?? "",
      // CertificateRequestStatus.Pending = 0
      status: 0,
      reviewerAddress: null,
      rejectionReason: null,
      certificateId: null,
      createdAt: now,
      updatedAt: now,
    });

    const result = doc.toObject({ flattenObjectIds: true }) as unknown as IMongoCertificateRequest;

    return NextResponse.json({ data: result, error: null }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create certificate request";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
