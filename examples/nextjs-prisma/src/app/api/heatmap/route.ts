import { NextRequest, NextResponse } from "next/server";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();

const ALLOWED_EVENT_TYPES = ["click", "scroll", "rage_click", "page_timing"] as const;
type EventType = (typeof ALLOWED_EVENT_TYPES)[number];

type EventPayload = {
  page: string;
  element?: string;
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  documentHeight?: number;
  sessionId?: string;
  eventType?: EventType;
  meta?: Record<string, unknown>;
  appVersion?: string;
};

type BatchPayload = { events: EventPayload[] };

function validateEvent(p: EventPayload): string | null {
  if (!p.page || typeof p.x !== "number" || typeof p.y !== "number" ||
      typeof p.viewportWidth !== "number" || typeof p.viewportHeight !== "number") {
    return "Missing required fields";
  }
  const et = p.eventType || "click";
  if (!ALLOWED_EVENT_TYPES.includes(et as EventType)) {
    return `Invalid eventType: ${et}`;
  }
  return null;
}

function toCreateData(p: EventPayload, deviceInfo: string | undefined): Prisma.HeatmapEventCreateManyInput {
  return {
    page: p.page,
    element: p.element || null,
    x: p.x,
    y: p.y,
    viewportWidth: p.viewportWidth,
    viewportHeight: p.viewportHeight,
    documentHeight: typeof p.documentHeight === "number" ? p.documentHeight : null,
    sessionId: p.sessionId || null,
    deviceInfo,
    eventType: p.eventType || "click",
    meta: (p.meta ?? undefined) as Prisma.InputJsonValue | undefined,
    appVersion: p.appVersion || null,
  };
}

/**
 * POST /api/heatmap
 * Records heatmap events. Accepts single payload or batch { events: [...] }.
 */
export async function POST(req: NextRequest) {
  let raw: EventPayload | BatchPayload;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const deviceInfo = req.headers.get("user-agent") || undefined;

  try {
    if ("events" in raw && Array.isArray(raw.events)) {
      const batch = raw.events.slice(0, 50);
      const errors: string[] = [];
      const validData: Prisma.HeatmapEventCreateManyInput[] = [];

      for (let i = 0; i < batch.length; i++) {
        const err = validateEvent(batch[i]);
        if (err) errors.push(`Event ${i}: ${err}`);
        else validData.push(toCreateData(batch[i], deviceInfo));
      }

      if (validData.length > 0) {
        await prisma.heatmapEvent.createMany({ data: validData });
      }

      return NextResponse.json({ ok: true, inserted: validData.length, errors: errors.length > 0 ? errors : undefined }, { status: 201 });
    }

    const payload = raw as EventPayload;
    const err = validateEvent(payload);
    if (err) return NextResponse.json({ error: err }, { status: 400 });

    await prisma.heatmapEvent.create({ data: toCreateData(payload, deviceInfo) });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("[heatmap] Failed to save event:", error);
    return NextResponse.json({ error: "Failed to record event" }, { status: 500 });
  }
}

/**
 * GET /api/heatmap
 * Returns aggregated heatmap data for a page.
 *
 * Query params:
 *   - page (required): page path
 *   - period: days to look back (default: 30)
 *   - gridSize: grid cell size in % (default: 5)
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const page = params.get("page");
  if (!page) {
    return NextResponse.json({ error: "Missing page parameter" }, { status: 400 });
  }

  const period = Math.min(Number(params.get("period")) || 30, 365);
  const gridSize = Math.max(1, Math.min(Number(params.get("gridSize")) || 5, 20));

  const since = new Date();
  since.setDate(since.getDate() - period);

  try {
    const cells = await prisma.$queryRaw<Array<{ gx: number; gy: number; intensity: bigint }>>`
      SELECT
        FLOOR(x * 100.0 / "viewportWidth" / ${gridSize})::int AS gx,
        FLOOR(
          CASE
            WHEN "documentHeight" IS NOT NULL AND "documentHeight" > 0
            THEN y * 100.0 / "documentHeight" / ${gridSize}
            ELSE y * 100.0 / "viewportHeight" / ${gridSize}
          END
        )::int AS gy,
        COUNT(*)::bigint AS intensity
      FROM "HeatmapEvent"
      WHERE page = ${page} AND "eventType" = 'click' AND "createdAt" >= ${since}
        AND "viewportWidth" > 0
      GROUP BY gx, gy
      ORDER BY intensity DESC
    `;

    const dimensions = await prisma.$queryRaw<[{ med_vw: number; med_doc_h: number }?]>`
      SELECT
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY "viewportWidth") AS med_vw,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY COALESCE("documentHeight", "viewportHeight")) AS med_doc_h
      FROM "HeatmapEvent"
      WHERE page = ${page} AND "eventType" = 'click' AND "createdAt" >= ${since}
    `;

    return NextResponse.json({
      page,
      gridSize,
      medianViewportWidth: Number(dimensions[0]?.med_vw ?? 375),
      medianDocumentHeight: Number(dimensions[0]?.med_doc_h ?? 800),
      cells: cells.map((c) => ({ gx: c.gx, gy: c.gy, intensity: Number(c.intensity) })),
    });
  } catch (error) {
    console.error("[heatmap] Failed to aggregate:", error);
    return NextResponse.json({ error: "Failed to aggregate" }, { status: 500 });
  }
}
