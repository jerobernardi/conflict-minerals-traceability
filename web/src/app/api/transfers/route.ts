/**
 * web/src/app/api/transfers/route.ts
 *
 * GET /api/transfers
 *   Returns transfer documents from MongoDB with optional address and role filtering.
 *
 * Query params:
 *   ?address=0x...          filter by sender or recipient address
 *   ?role=incoming          filter where `to` = address (pending or any status)
 *   ?role=outgoing          filter where `from` = address
 *   ?role=all               returns both incoming and outgoing (default when address provided)
 *
 * Returns ApiResponse<IMongoTransfer[]>
 */

import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { TransferModel } from "@/models";
import type { ApiResponse, IMongoTransfer } from "@/types";

export async function GET(
  request: NextRequest
): Promise<NextResponse<ApiResponse<IMongoTransfer[]>>> {
  try {
    await connectToDatabase();

    const { searchParams } = request.nextUrl;
    const address = searchParams.get("address");
    const role = searchParams.get("role") ?? "all";

    if (!address) {
      return NextResponse.json(
        { data: null, error: "address required" },
        { status: 400 }
      );
    }

    // Build the MongoDB filter query
    const query: Record<string, unknown> = {};

    if (address) {
      if (role === "incoming") {
        query.to = address;
      } else if (role === "outgoing") {
        query.from = address;
      } else {
        // "all" — return transfers where the address is either sender or recipient
        query.$or = [{ from: address }, { to: address }];
      }
    }

    const transfers = await TransferModel.find(query)
      .sort({ blockNumber: -1 })
      .lean<IMongoTransfer[]>();

    return NextResponse.json({ data: transfers, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch transfers";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
