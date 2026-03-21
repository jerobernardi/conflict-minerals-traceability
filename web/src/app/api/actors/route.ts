/**
 * web/src/app/api/actors/route.ts
 *
 * GET /api/actors
 *   Returns actors from MongoDB, with optional query param filtering.
 *
 * Query params:
 *   ?role=1          filter by ActorRole enum ordinal (e.g. 1 = Extractor)
 *   ?isActive=true   filter active (true) or inactive (false) actors
 *   ?address=0x...   return actors matching a specific wallet address
 *
 * Returns ApiResponse<IMongoActor[]>
 */

import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { ActorModel } from "@/models";
import type { ApiResponse, IMongoActor } from "@/types";

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoActor[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;

    // Build filter query from provided search params
    const query: Record<string, unknown> = {};

    const role = searchParams.get("role");
    if (role !== null) {
      const roleNum = parseInt(role, 10);
      if (!isNaN(roleNum)) {
        query.role = roleNum;
      }
    }

    const isActive = searchParams.get("isActive");
    if (isActive !== null) {
      query.isActive = isActive === "true";
    }

    const address = searchParams.get("address");
    if (address) {
      query.actorAddress = address;
    }

    const actors = await ActorModel.find(query)
      .sort({ blockNumber: 1 })
      .lean<IMongoActor[]>();

    return NextResponse.json({ data: actors, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch actors";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
