/**
 * web/src/app/api/profile/route.ts
 *
 * GET /api/profile?address=0x...
 *
 * Returns a ProfileResponse aggregating MongoDB data for the given address.
 * All five queries run concurrently via Promise.all.
 * No contract calls — profile data comes exclusively from the MongoDB index.
 *
 * Query params:
 *   ?address=0x...   required — Ethereum wallet address to look up
 *
 * Returns ApiResponse<ProfileResponse>
 * 400 when address param is missing.
 * 500 on unexpected errors.
 * 200 with null actor and empty arrays for unregistered addresses.
 */

import { NextRequest, NextResponse } from "next/server";
import { addressPattern } from "@/lib/addressPattern";
import { connectToDatabase } from "@/lib/mongodb";
import {
  ActorModel,
  MaterialModel,
  TransferModel,
  CertificateModel,
  ProcessModel,
} from "@/models";
import type {
  ProfileApiResponse,
  IMongoActor,
  IMongoMaterial,
  IMongoTransfer,
} from "@/types";

export async function GET(
  request: NextRequest
): Promise<NextResponse<ProfileApiResponse>> {
  const { searchParams } = request.nextUrl;
  const address = searchParams.get("address");

  if (!address) {
    return NextResponse.json(
      { data: null, error: "Missing required query param: address" },
      { status: 400 }
    );
  }

  // Case-insensitive regex for Ethereum address comparison.
  // Ethereum addresses are hex strings that may be checksummed (mixed-case)
  // or fully lowercase depending on the indexing path.
  const addressRegex = addressPattern(address);

  try {
    await connectToDatabase();

    const [
      actor,
      ownedMaterials,
      acceptedTransfers,
      totalCertificates,
      totalProcesses,
    ] = await Promise.all([
      // actor — null when not registered
      ActorModel.findOne({ actorAddress: addressRegex }).lean<IMongoActor>(),

      // Materials created by this address
      MaterialModel.find({ creator: addressRegex })
        .sort({ blockNumber: 1 })
        .lean<IMongoMaterial[]>(),

      // Transfers sent by this address that were accepted (status === 1)
      // TransferStatus.Accepted = 1
      TransferModel.find({ from: addressRegex, status: 1 })
        .lean<IMongoTransfer[]>(),

      // Count of certificates issued by this address
      CertificateModel.countDocuments({ issuerAddress: addressRegex }),

      // Count of processes performed at this address (plant field)
      ProcessModel.countDocuments({ plant: addressRegex }),
    ]);

    // Fetch the materials referenced by accepted transfers.
    // De-duplicate materialIds in case the same material was transferred
    // multiple times (edge case — one material can only have one owner at a
    // time, but defensive de-duplication is cheap).
    let transferredMaterials: IMongoMaterial[] = [];
    if (acceptedTransfers.length > 0) {
      const materialIds = [
        ...new Set(acceptedTransfers.map((t) => t.materialId)),
      ];
      transferredMaterials = await MaterialModel.find({
        id: { $in: materialIds },
      })
        .sort({ blockNumber: 1 })
        .lean<IMongoMaterial[]>();
    }

    return NextResponse.json({
      data: {
        actor: actor ?? null,
        ownedMaterials,
        transferredMaterials,
        totalCertificates,
        totalProcesses,
      },
      error: null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch profile data";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
