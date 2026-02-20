import { NextRequest, NextResponse } from "next/server";
import { PrismaClient, Prisma } from "@prisma/client";
import { isDeadClick } from "@/lib/dead-clicks";

const prisma = new PrismaClient();

/**
 * GET /api/heatmap/metrics
 * Dashboard metrics: top pages, top elements, activity chart, bounce rate,
 * scroll depth, rage clicks, page timing.
 *
 * Query params:
 *   - period: days (default: 30, max: 365)
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const period = Math.min(Number(params.get("period")) || 30, 365);

  const since = new Date();
  since.setDate(since.getDate() - period);

  try {
    const periodCond = Prisma.sql`"createdAt" >= ${since}`;
    const clickCond = Prisma.sql`"eventType" = 'click'`;

    const [topPages, topElements, activityChart, bounceData, scrollDepth, rageClicks, pageTiming] =
      await Promise.all([
        prisma.$queryRaw<Array<{ page: string; clicks: bigint; users: bigint }>>`
          SELECT page, COUNT(*)::bigint AS clicks, COUNT(DISTINCT "userId")::bigint AS users
          FROM "HeatmapEvent"
          WHERE ${clickCond} AND ${periodCond}
          GROUP BY page ORDER BY clicks DESC LIMIT 10
        `,
        prisma.$queryRaw<Array<{ element: string; page: string; clicks: bigint }>>`
          SELECT element, page, COUNT(*)::bigint AS clicks
          FROM "HeatmapEvent"
          WHERE ${clickCond} AND ${periodCond} AND element IS NOT NULL
          GROUP BY element, page ORDER BY clicks DESC LIMIT 20
        `,
        prisma.$queryRaw<Array<{ date: Date; clicks: bigint; users: bigint }>>`
          SELECT DATE("createdAt") AS date, COUNT(*)::bigint AS clicks, COUNT(DISTINCT "userId")::bigint AS users
          FROM "HeatmapEvent"
          WHERE ${clickCond} AND ${periodCond}
          GROUP BY DATE("createdAt") ORDER BY date ASC
        `,
        prisma.$queryRaw<[{ total_sessions: bigint; bounce_sessions: bigint }]>`
          SELECT COUNT(*)::bigint AS total_sessions,
            COUNT(CASE WHEN cnt = 1 THEN 1 END)::bigint AS bounce_sessions
          FROM (
            SELECT "sessionId", COUNT(*) AS cnt
            FROM "HeatmapEvent"
            WHERE ${clickCond} AND ${periodCond} AND "sessionId" IS NOT NULL
            GROUP BY "sessionId"
          ) sub
        `,
        prisma.$queryRaw<Array<{ page: string; avg_depth: number; sessions: bigint }>>`
          SELECT page, AVG(CAST(meta->>'depth' AS INT)) AS avg_depth,
            COUNT(DISTINCT "sessionId")::bigint AS sessions
          FROM "HeatmapEvent"
          WHERE "eventType" = 'scroll' AND ${periodCond} AND meta IS NOT NULL
          GROUP BY page ORDER BY avg_depth DESC LIMIT 10
        `.catch(() => [] as Array<{ page: string; avg_depth: number; sessions: bigint }>),
        prisma.$queryRaw<Array<{ page: string; element: string | null; count: bigint }>>`
          SELECT page, element, COUNT(*)::bigint AS count
          FROM "HeatmapEvent"
          WHERE "eventType" = 'rage_click' AND ${periodCond}
          GROUP BY page, element ORDER BY count DESC LIMIT 20
        `.catch(() => [] as Array<{ page: string; element: string | null; count: bigint }>),
        prisma.$queryRaw<Array<{ page: string; p50_lcp: number }>>`
          SELECT page,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY CAST(meta->>'lcp' AS FLOAT)) AS p50_lcp
          FROM "HeatmapEvent"
          WHERE "eventType" = 'page_timing' AND ${periodCond} AND meta IS NOT NULL
          GROUP BY page ORDER BY p50_lcp DESC LIMIT 10
        `.catch(() => [] as Array<{ page: string; p50_lcp: number }>),
      ]);

    const deadClicks = topElements.filter((el) => isDeadClick(el.element));
    const totalElClicks = topElements.reduce((s, el) => s + Number(el.clicks), 0);
    const bounceRow = bounceData[0];
    const totalSessions = Number(bounceRow?.total_sessions ?? 0);
    const bounceSessions = Number(bounceRow?.bounce_sessions ?? 0);
    const bounceRate = totalSessions > 0 ? Math.round((bounceSessions / totalSessions) * 10000) / 100 : 0;

    return NextResponse.json({
      period,
      topPages: topPages.map((p) => ({ page: p.page, clicks: Number(p.clicks), users: Number(p.users) })),
      topElements: topElements.map((el) => ({ element: el.element, page: el.page, clicks: Number(el.clicks) })),
      activityChart: activityChart.map((d) => ({ date: d.date, clicks: Number(d.clicks), users: Number(d.users) })),
      bounceRate,
      totalSessions,
      bounceSessions,
      deadClicks: deadClicks.map((dc) => ({
        element: dc.element, page: dc.page, clicks: Number(dc.clicks),
        percentOfTotal: totalElClicks > 0 ? Math.round((Number(dc.clicks) / totalElClicks) * 10000) / 100 : 0,
      })),
      scrollDepth: (scrollDepth as Array<{ page: string; avg_depth: number; sessions: bigint }>).map((s) => ({
        page: s.page, avgDepth: Math.round(Number(s.avg_depth)), sessions: Number(s.sessions),
      })),
      rageClicks: (rageClicks as Array<{ page: string; element: string | null; count: bigint }>).map((r) => ({
        page: r.page, element: r.element, count: Number(r.count),
      })),
      pageTiming: (pageTiming as Array<{ page: string; p50_lcp: number }>).map((t) => ({
        page: t.page, p50Lcp: Math.round(Number(t.p50_lcp)),
      })),
    });
  } catch (error) {
    console.error("[heatmap/metrics] Failed:", error);
    return NextResponse.json({ error: "Failed to compute metrics" }, { status: 500 });
  }
}
