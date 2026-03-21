/**
 * web/src/app/api/materials/[id]/route.ts
 *
 * GET /api/materials/[id]
 *   Returns a single material from MongoDB by its on-chain uint256 ID.
 *
 * Path params:
 *   id — the uint256 material ID as a decimal string
 *
 * Returns ApiResponse<IMongoMaterial>
 * Returns 404 if the material has not been indexed yet.
 */

import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { MaterialModel } from "@/models";
import type { ApiResponse, IMongoMaterial } from "@/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<ApiResponse<IMongoMaterial>>> {
  try {
    await connectToDatabase();

    const { id } = await params;

    const material = await MaterialModel.findOne({ id }).lean<IMongoMaterial>();

    if (!material) {
      return NextResponse.json(
        { data: null, error: `Material with id "${id}" not found` },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: material, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch material";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
