/**
 * web/src/app/api/certificate-requests/[id]/route.ts
 *
 * GET /api/certificate-requests/:id
 *   Returns a single certificate request by its MongoDB _id.
 *
 * PATCH /api/certificate-requests/:id
 *   Updates a pending certificate request (approve or reject).
 *
 *   Body for approve: { action: "approve", reviewerAddress: string, certificateId: string }
 *   Body for reject:  { action: "reject",  reviewerAddress: string, rejectionReason: string }
 *
 * Returns ApiResponse<IMongoCertificateRequest>
 */

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { connectToDatabase } from "@/lib/mongodb";
import { CertificateRequestModel } from "@/models";
import type { ApiResponse, IMongoCertificateRequest } from "@/types";

// ---------------------------------------------------------------------------
// Request body type for PATCH
// ---------------------------------------------------------------------------

interface PatchCertificateRequestBody {
  action: "approve" | "reject";
  reviewerAddress: string;
  rejectionReason?: string;
  certificateId?: string;
}

// ---------------------------------------------------------------------------
// Route segment config — extract params from the URL
// ---------------------------------------------------------------------------

interface RouteContext {
  params: Promise<{ id: string }>;
}

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------

export async function GET(
  _request: NextRequest,
  context: RouteContext
): Promise<NextResponse<ApiResponse<IMongoCertificateRequest>>> {
  try {
    await connectToDatabase();

    const { id } = await context.params;

    const doc = await CertificateRequestModel.findById(id).lean<IMongoCertificateRequest>();

    if (!doc) {
      return NextResponse.json(
        { data: null, error: "Certificate request not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: doc, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch certificate request";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PATCH — approve or reject a pending certificate request
// ---------------------------------------------------------------------------

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<ApiResponse<IMongoCertificateRequest>>> {
  try {
    await connectToDatabase();

    const { id } = await context.params;
    const body = (await request.json()) as PatchCertificateRequestBody;

    // Validate action
    if (body.action !== "approve" && body.action !== "reject") {
      return NextResponse.json(
        { data: null, error: "action must be 'approve' or 'reject'" },
        { status: 400 }
      );
    }

    // Validate reviewerAddress
    if (!body.reviewerAddress) {
      return NextResponse.json(
        { data: null, error: "reviewerAddress is required" },
        { status: 400 }
      );
    }

    // The body is untrusted JSON: only accept the expected primitive types
    if (
      !ethers.isAddress(body.reviewerAddress) ||
      (body.certificateId !== undefined &&
        (typeof body.certificateId !== "string" || !/^\d+$/.test(body.certificateId))) ||
      (body.rejectionReason !== undefined && typeof body.rejectionReason !== "string")
    ) {
      return NextResponse.json(
        { data: null, error: "Invalid reviewerAddress, certificateId or rejectionReason" },
        { status: 400 }
      );
    }

    // Find the existing request
    const existing = await CertificateRequestModel.findById(id);

    if (!existing) {
      return NextResponse.json(
        { data: null, error: "Certificate request not found" },
        { status: 404 }
      );
    }

    // Only pending requests can be reviewed
    // CertificateRequestStatus.Pending = 0
    if (existing.status !== 0) {
      return NextResponse.json(
        { data: null, error: "Only pending requests can be reviewed" },
        { status: 400 }
      );
    }

    const now = new Date();

    if (body.action === "approve") {
      // certificateId is required for approval
      if (!body.certificateId) {
        return NextResponse.json(
          { data: null, error: "certificateId is required when approving a request" },
          { status: 400 }
        );
      }

      const updated = await CertificateRequestModel.findByIdAndUpdate(
        id,
        {
          $set: {
            // CertificateRequestStatus.Approved = 1
            status: 1,
            reviewerAddress: body.reviewerAddress.toLowerCase(),
            certificateId: body.certificateId,
            updatedAt: now,
          },
        },
        { new: true, lean: true }
      ) as IMongoCertificateRequest | null;

      if (!updated) {
        return NextResponse.json(
          { data: null, error: "Failed to update certificate request" },
          { status: 500 }
        );
      }

      return NextResponse.json({ data: updated, error: null });
    }

    // action === "reject"
    if (!body.rejectionReason) {
      return NextResponse.json(
        { data: null, error: "rejectionReason is required when rejecting a request" },
        { status: 400 }
      );
    }

    const updated = await CertificateRequestModel.findByIdAndUpdate(
      id,
      {
        $set: {
          // CertificateRequestStatus.Rejected = 2
          status: 2,
          reviewerAddress: body.reviewerAddress.toLowerCase(),
          rejectionReason: body.rejectionReason,
          updatedAt: now,
        },
      },
      { new: true, lean: true }
    ) as IMongoCertificateRequest | null;

    if (!updated) {
      return NextResponse.json(
        { data: null, error: "Failed to update certificate request" },
        { status: 500 }
      );
    }

    return NextResponse.json({ data: updated, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update certificate request";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
