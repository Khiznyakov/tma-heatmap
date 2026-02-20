import { NextRequest, NextResponse } from "next/server";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * GET /api/heatmap/sessions
 * Lists sessions with event counts and metadata.
 *
 * Query params:
 *   - period: days (default: 30)
 *   - page: filter by page (optional)
 *   - limit: max results (default: 50, max: 200)
 *   - offset: pagination offset (default: 0)
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const period = Math.min(Number(params.get("period")) || 30, 365);
  const page = params.get("page") || null;
  const limit = Math.min(Number(params.get("limit")) || 50, 200);
  const offset = Number(params.get("offset")) || 0;

  const since = new Date();
  since.setDate(since.getDate() - period);

  try {
    const conditions: Prisma.Sql[] = [
      Prisma.sql`"sessionId" IS NOT NULL`,
      Prisma.sql`"createdAt" >= ${since}`,
    ];

    if (page) {
      conditions.push(
        Prisma.sql`"sessionId" IN (SELECT DISTINCT "sessionId" FROM "HeatmapEvent" WHERE page = ${page} AND "sessionId" IS NOT NULL)`
      );
    }

    const whereClause = Prisma.join(conditions, " AND ");

    const sessions = await prisma.$queryRaw<
      Array<{
        sessionId: string;
        first_event: Date;
        last_event: Date;
        event_count: bigint;
        page_count: bigint;
        pages: string;
      }>
    >`
      SELECT
        "sessionId",
        MIN("createdAt") AS first_event,
        MAX("createdAt") AS last_event,
        COUNT(*)::bigint AS event_count,
        COUNT(DISTINCT page)::bigint AS page_count,
        STRING_AGG(DISTINCT page, ', ' ORDER BY page) AS pages
      FROM "HeatmapEvent"
      WHERE ${whereClause}
      GROUP BY "sessionId"
      ORDER BY last_event DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    const [{ total }] = await prisma.$queryRaw<[{ total: bigint }]>`
      SELECT COUNT(DISTINCT "sessionId")::bigint AS total
      FROM "HeatmapEvent"
      WHERE ${whereClause}
    `;

    return NextResponse.json({
      sessions: sessions.map((s) => ({
        sessionId: s.sessionId,
        firstEvent: s.first_event,
        lastEvent: s.last_event,
        durationMs: new Date(s.last_event).getTime() - new Date(s.first_event).getTime(),
        eventCount: Number(s.event_count),
        pageCount: Number(s.page_count),
        pages: s.pages,
      })),
      total: Number(total),
      limit,
      offset,
    });
  } catch (error) {
    console.error("[heatmap/sessions] Failed:", error);
    return NextResponse.json({ error: "Failed to list sessions" }, { status: 500 });
  }
}
