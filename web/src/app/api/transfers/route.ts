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
import { TransferModel, MaterialModel } from "@/models";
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

    // Enrich with material names — fetch unique materialIds in one query
    const materialIds = [...new Set(transfers.map((t) => t.materialId))];
    const materials = await MaterialModel.find(
      { id: { $in: materialIds } },
      { id: 1, mineralType: 1, origin: 1 }
    ).lean<{ id: string; mineralType: string; origin: string }[]>();

    const nameByMaterialId = new Map(
      materials.map((m) => [m.id, `${m.mineralType} · ${m.origin}`])
    );

    const enriched: IMongoTransfer[] = transfers.map((t) => {
      const materialName = nameByMaterialId.get(t.materialId);
      return materialName !== undefined ? { ...t, materialName } : t;
    });

    return NextResponse.json({ data: enriched, error: null });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch transfers";
    return NextResponse.json({ data: null, error: message }, { status: 500 });
  }
}
