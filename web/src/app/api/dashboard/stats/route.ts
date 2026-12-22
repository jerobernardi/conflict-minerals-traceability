/**
 * web/src/app/api/dashboard/stats/route.ts
 *
 * GET /api/dashboard/stats?address={walletAddress}&role={roleNumber}
 *
 * Returns aggregated statistics and recent activity for the requesting actor.
 * Role 8 is a client-side sentinel for the platform admin — no address filter
 * is applied in that case.
 *
 * TransferStatus numeric literals (DECISION 7):
 *   0 = Pending, 1 = Accepted, 2 = Rejected
 *
 * MaterialStatus numeric literals:
 *   5 = Delivered
 *
 * ActorRole numeric literals:
 *   6 = Certifier, 7 = Auditor, 8 = Admin sentinel
 */

import { NextRequest, NextResponse } from "next/server";
import { addressPattern } from "@/lib/addressPattern";
import { connectToDatabase } from "@/lib/mongodb";
import { MaterialModel, CertificateModel, TransferModel } from "@/models";
import type {
  DashboardStatsApiResponse,
  ActivityItem,
  ActivityItemType,
} from "@/types";

/** Safe ISO string converter — handles both Date objects and fallback. */
function toISO(date: unknown): string {
  if (date instanceof Date) return date.toISOString();
  return new Date().toISOString();
}

export async function GET(
  req: NextRequest
): Promise<NextResponse<DashboardStatsApiResponse>> {
  const { searchParams } = new URL(req.url);
  const address = searchParams.get("address");
  const roleParam = searchParams.get("role");

  if (!address || !roleParam) {
    return NextResponse.json({
      data: null,
      error: "Missing required parameters: address and role",
    });
  }

  const role = parseInt(roleParam, 10);
  if (isNaN(role)) {
    return NextResponse.json({ data: null, error: "Invalid role parameter" });
  }

  try {
    await connectToDatabase();

    // Admin sentinel (role=8): no address filter on any query.
    const isAdmin = role === 8;
    // Auditor (role=7): materialsCreated counts across ALL actors.
    const isAuditor = role === 7;
    // Certifier (role=6): certificatesIssued is populated.
    const isCertifier = role === 6;

    // Case-insensitive address regex — Ethereum addresses are hex-only, safe.
    const addrRegex = addressPattern(address);

    // -------------------------------------------------------------------------
    // Stats counts
    // -------------------------------------------------------------------------

    let materialsCreated: number;
    let materialsReceived: number;
    let transfersPending: number;
    let certificatesIssued: number;
    let activeMaterials: number;

    if (isAdmin) {
      [
        materialsCreated,
        materialsReceived,
        transfersPending,
        certificatesIssued,
        activeMaterials,
      ] = await Promise.all([
        MaterialModel.countDocuments({}),
        // TransferStatus.Accepted = 1
        TransferModel.countDocuments({ status: 1 }),
        // TransferStatus.Pending = 0
        TransferModel.countDocuments({ status: 0 }),
        CertificateModel.countDocuments({}),
        // MaterialStatus.Delivered = 5
        MaterialModel.countDocuments({ status: { $ne: 5 } }),
      ]);
    } else if (isAuditor) {
      [
        materialsCreated,
        materialsReceived,
        transfersPending,
        certificatesIssued,
        activeMaterials,
      ] = await Promise.all([
        // Auditors see global totals for materialsCreated
        MaterialModel.countDocuments({}),
        TransferModel.countDocuments({ to: addrRegex, status: 1 }),
        TransferModel.countDocuments({ to: addrRegex, status: 0 }),
        Promise.resolve(0),
        MaterialModel.countDocuments({ creator: addrRegex, status: { $ne: 5 } }),
      ]);
    } else {
      [
        materialsCreated,
        materialsReceived,
        transfersPending,
        certificatesIssued,
        activeMaterials,
      ] = await Promise.all([
        MaterialModel.countDocuments({ creator: addrRegex }),
        TransferModel.countDocuments({ to: addrRegex, status: 1 }),
        TransferModel.countDocuments({ to: addrRegex, status: 0 }),
        isCertifier
          ? CertificateModel.countDocuments({ issuerAddress: addrRegex })
          : Promise.resolve(0),
        MaterialModel.countDocuments({
          creator: addrRegex,
          status: { $ne: 5 },
        }),
      ]);
    }

    // -------------------------------------------------------------------------
    // Recent activity — up to 10 items, desc by indexedAt
    // -------------------------------------------------------------------------

    const LIMIT = 10;
    const activityBuckets: Promise<ActivityItem[]>[] = [];

    if (isAdmin) {
      // Admin: all activity, no address filter
      activityBuckets.push(
        MaterialModel.find({})
          .sort({ indexedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              type: "material_created" as ActivityItemType,
              label: `${String(d.mineralType)} batch #${String(d.id)} created`,
              timestamp: toISO(d.indexedAt),
              materialId: Number(d.id),
            }))
          ),
        TransferModel.find({ status: 1 })
          .sort({ indexedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              type: "transfer_received" as ActivityItemType,
              label: `Transfer of material #${String(d.materialId)} accepted`,
              timestamp: toISO(d.indexedAt),
              materialId: Number(d.materialId),
            }))
          ),
        CertificateModel.find({})
          .sort({ indexedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              type: "certificate_issued" as ActivityItemType,
              label: `Certificate #${String(d.id)} issued for material #${String(d.materialId)}`,
              timestamp: toISO(d.indexedAt),
              materialId: Number(d.materialId),
            }))
          )
      );
    } else {
      // material_created: by this address (all roles); auditor gets global
      activityBuckets.push(
        MaterialModel.find(isAuditor ? {} : { creator: addrRegex })
          .sort({ indexedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              type: "material_created" as ActivityItemType,
              label: `${String(d.mineralType)} batch #${String(d.id)} created`,
              timestamp: toISO(d.indexedAt),
              materialId: Number(d.id),
            }))
          )
      );

      // transfer_received: accepted transfers to this address
      activityBuckets.push(
        TransferModel.find({ to: addrRegex, status: 1 })
          .sort({ indexedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              type: "transfer_received" as ActivityItemType,
              label: `Transfer of material #${String(d.materialId)} received`,
              timestamp: toISO(d.indexedAt),
              materialId: Number(d.materialId),
            }))
          )
      );

      // transfer_sent: from this address
      activityBuckets.push(
        TransferModel.find({ from: addrRegex })
          .sort({ indexedAt: -1 })
          .limit(LIMIT)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              type: "transfer_sent" as ActivityItemType,
              label: `Transfer of material #${String(d.materialId)} sent`,
              timestamp: toISO(d.indexedAt),
              materialId: Number(d.materialId),
            }))
          )
      );

      // certificate_issued: certifiers only
      if (isCertifier) {
        activityBuckets.push(
          CertificateModel.find({ issuerAddress: addrRegex })
            .sort({ indexedAt: -1 })
            .limit(LIMIT)
            .lean()
            .then((docs) =>
              docs.map((d) => ({
                type: "certificate_issued" as ActivityItemType,
                label: `Certificate #${String(d.id)} issued for material #${String(d.materialId)}`,
                timestamp: toISO(d.indexedAt),
                materialId: Number(d.materialId),
              }))
            )
        );
      }
    }

    const recentActivity = (await Promise.all(activityBuckets))
      .flat()
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, LIMIT);

    return NextResponse.json({
      data: {
        stats: {
          materialsCreated,
          materialsReceived,
          transfersPending,
          certificatesIssued,
          activeMaterials,
        },
        recentActivity,
      },
      error: null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ data: null, error: message });
  }
}
