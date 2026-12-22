/**
 * web/src/app/api/materials/route.ts
 *
 * GET /api/materials
 *   Returns materials from MongoDB, with optional query param filtering.
 *
 * Query params:
 *   ?owner=0x...      filter by creator address (case-sensitive)
 *   ?status=0         filter by MaterialStatus enum ordinal
 *   ?mineralType=...  filter by mineral type string (e.g. "Cobalt")
 *
 * Returns ApiResponse<IMongoMaterial[]>
 */

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { addressPattern } from "@/lib/addressPattern";
import { connectToDatabase } from "@/lib/mongodb";
import { MaterialModel } from "@/models";
import type { ApiResponse, IMongoMaterial } from "@/types";

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoMaterial[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;

    // Build filter query from provided search params
    const query: Record<string, unknown> = {};

    const owner = searchParams.get("owner");
    if (owner) {
      // Normalize to checksum address for consistent case comparison,
      // then use a case-insensitive regex to handle any case stored by sync.
      let normalizedOwner = owner;
      try {
        normalizedOwner = ethers.getAddress(owner);
      } catch {
        // If the address is invalid, fall through with the raw value
      }
      query.creator = { $regex: addressPattern(normalizedOwner) };
    }

    const status = searchParams.get("status");
    if (status !== null) {
      const statusNum = parseInt(status, 10);
      if (!isNaN(statusNum)) {
        query.status = statusNum;
      }
    }

    const mineralType = searchParams.get("mineralType");
    if (mineralType) {
      query.mineralType = mineralType;
    }

    const materials = await MaterialModel.find(query)
      .sort({ blockNumber: 1 })
      .lean<IMongoMaterial[]>();

    return NextResponse.json({ data: materials, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch materials";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
