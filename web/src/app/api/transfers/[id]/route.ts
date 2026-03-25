/**
 * web/src/app/api/transfers/[id]/route.ts
 *
 * GET /api/transfers/[id]
 *   Returns a single transfer document by its on-chain `id` field (decimal string).
 *
 * Returns ApiResponse<IMongoTransfer>
 */

import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { TransferModel } from "@/models";
import type { ApiResponse, IMongoTransfer } from "@/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<ApiResponse<IMongoTransfer>>> {
  try {
    await connectToDatabase();

    const { id } = await params;

    if (!/^\d+$/.test(id)) {
      return NextResponse.json(
        { data: null, error: "Invalid id" },
        { status: 400 }
      );
    }

    const transfer = await TransferModel.findOne({ id }).lean<IMongoTransfer>();

    if (!transfer) {
      return NextResponse.json(
        { data: null, error: `Transfer with id ${id} not found` },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: transfer, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch transfer";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
