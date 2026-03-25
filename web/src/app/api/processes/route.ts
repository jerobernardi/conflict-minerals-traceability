/**
 * web/src/app/api/processes/route.ts
 *
 * GET /api/processes
 *   Returns process documents from MongoDB for a given material.
 *
 * Query params:
 *   ?materialId=1   (required) — filter by the on-chain material ID as decimal string
 *
 * Returns ApiResponse<IMongoProcess[]>
 * Results are sorted by blockNumber ascending (chronological order).
 */

import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { ProcessModel } from "@/models";
import type { ApiResponse, IMongoProcess } from "@/types";

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoProcess[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;

    const materialId = searchParams.get("materialId");
    if (!materialId) {
      return NextResponse.json(
        { data: null, error: "materialId query parameter is required" },
        { status: 400 }
      );
    }

    const processes = await ProcessModel.find({ materialId })
      .sort({ blockNumber: 1 })
      .lean<IMongoProcess[]>();

    return NextResponse.json({ data: processes, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch processes";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
