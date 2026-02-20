import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * DELETE /api/heatmap/cleanup
 * Removes heatmap events older than N days.
 * Protect this endpoint with a secret or auth middleware in production.
 *
 * Query params:
 *   - secret: must match CRON_SECRET env var
 *   - retention_days: days to keep (default: 180)
 */
export async function DELETE(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const secret = params.get("secret");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || secret !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const retentionDays = Number(params.get("retention_days")) || 180;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - retentionDays);

  try {
    let totalDeleted = 0;
    const batchSize = 1000;

    while (true) {
      const batch = await prisma.heatmapEvent.findMany({
        where: { createdAt: { lt: cutoff } },
        select: { id: true },
        take: batchSize,
      });

      if (batch.length === 0) break;

      await prisma.heatmapEvent.deleteMany({
        where: { id: { in: batch.map((b) => b.id) } },
      });

      totalDeleted += batch.length;
      if (batch.length < batchSize) break;
    }

    const remaining = await prisma.heatmapEvent.count();

    return NextResponse.json({ deleted: totalDeleted, remaining });
  } catch (error) {
    console.error("[heatmap/cleanup] Failed:", error);
    return NextResponse.json({ error: "Failed to cleanup" }, { status: 500 });
  }
}
