# tma-heatmap

Lightweight heatmap analytics toolkit for **Telegram MiniApps** and web applications. Track clicks, scroll depth, page performance, and rage clicks with zero framework lock-in.

```
npm install @tma-heatmap/tracker @tma-heatmap/ui
```

## Why tma-heatmap?

- **Built for mobile-first apps** — coordinate normalization handles varying viewport sizes (especially relevant for Telegram MiniApps across iOS/Android)
- **Privacy-friendly** — no cookies, sessions stored in `sessionStorage` (tab-scoped), no PII collected
- **Zero overhead** — events are batched and sent via `sendBeacon` (works even during page unload), with `fetch` fallback
- **Headless UI** — visualization components ship with no CSS framework dependency; style them however you want
- **Sampling built-in** — set `samplingRate: 0.1` for high-traffic apps to keep costs down

## Packages

| Package | Size | Description |
|---------|------|-------------|
| [`@tma-heatmap/tracker`](./packages/tracker) | ~3 KB | Client-side tracking hooks (React 18+) |
| [`@tma-heatmap/ui`](./packages/ui) | ~4 KB | Headless visualization components (React 18+) |

## Quick Start

### 1. Add Tracking (Client-Side)

```tsx
'use client';

import {
  useHeatmapTracking,
  useScrollDepthTracking,
  usePageTiming,
} from '@tma-heatmap/tracker';

function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  useHeatmapTracking({ apiUrl: '/api/heatmap' });
  useScrollDepthTracking({ apiUrl: '/api/heatmap' });
  usePageTiming({ apiUrl: '/api/heatmap' });

  return <>{children}</>;
}
```

### 2. Visualize (Admin Dashboard)

```tsx
import { HeatmapCanvas } from '@tma-heatmap/ui';

function HeatmapView({ cells, gridSize, medianViewportWidth, medianDocumentHeight }) {
  return (
    <HeatmapCanvas
      cells={cells}
      gridSize={gridSize}
      width={400}
      medianViewportWidth={medianViewportWidth}
      medianDocumentHeight={medianDocumentHeight}
    />
  );
}
```

### 3. Set Up Server API

See the complete [Next.js + Prisma example](./examples/nextjs-prisma) for a production-ready server implementation.

---

## Features

### Click Tracking
Captures `pageX`/`pageY` (scroll-safe), element CSS selector, viewport dimensions, and document height. Events are batched and flushed periodically or on page visibility change / unload.

### Rage Click Detection
Detects rapid clicks in the same area — configurable radius (px), time window (ms), and click threshold. Rage clicks are sent as separate `rage_click` events with metadata.

### Scroll Depth Milestones
Fires once per milestone (25%, 50%, 75%, 100%) per page view. Resets on client-side navigation. Throttled scroll handler (200ms default).

### Page Timing
Collects TTFB, DOM Content Loaded, and LCP (Largest Contentful Paint) via the Performance API. Fires once per unique page path.

### Session Replay
Canvas-based click replay player with playback controls (play/pause/seek/speed). Headless `useSessionPlayer` hook for custom UI, or use the built-in `SessionPlayer` component.

### Dead Click Detection
Server-side utility to identify clicks on non-interactive elements (divs, spans) — helps find UI elements that users expect to be clickable but aren't.

---

## API Reference

### `@tma-heatmap/tracker`

#### `useHeatmapTracking(options?)`

Main tracking hook. Attaches a `click` listener to `document` and batches events.

```ts
type UseHeatmapTrackingOptions = {
  apiUrl?: string;          // Default: '/api/analytics/heatmap'
  samplingRate?: number;    // 0-1, default: 1.0 (track all)
  enabled?: boolean;        // Default: true
  getPage?: () => string;   // Default: () => window.location.pathname
  sessionId?: string;       // Override auto-generated session ID

  rageClick?: {
    radius?: number;        // Max px between clicks. Default: 20
    timeWindow?: number;    // Detection window in ms. Default: 1000
    clickCount?: number;    // Clicks to trigger. Default: 3
  };

  batch?: {
    bufferSize?: number;    // Flush after N events. Default: 10
    flushInterval?: number; // Flush interval in ms. Default: 5000
  };
};
```

#### `useScrollDepthTracking(options?)`

Tracks scroll depth milestones. Each milestone fires only once per page view.

```ts
type UseScrollDepthOptions = {
  apiUrl?: string;
  enabled?: boolean;
  getPage?: () => string;
  sessionId?: string;
  milestones?: number[];    // Default: [25, 50, 75, 100]
  throttleMs?: number;      // Scroll throttle. Default: 200
};
```

#### `usePageTiming(options?)`

Collects performance metrics (TTFB, DOM loaded, LCP). Fires once per unique page.

```ts
type UsePageTimingOptions = {
  apiUrl?: string;
  enabled?: boolean;
  getPage?: () => string;
  sessionId?: string;
  collectDelay?: number;    // Wait for LCP to settle. Default: 3000ms
};
```

#### `sendEvents(apiUrl, payload)`

Low-level utility to send event data. Uses `sendBeacon` with `fetch` fallback.

#### `getOrCreateSession()`

Returns `{ sessionId, sessionStart }` stored in `sessionStorage`.

---

### `@tma-heatmap/ui`

#### `<HeatmapCanvas />`

Canvas-based heatmap renderer with radial gradients. Zero CSS dependencies.

```ts
type HeatmapCanvasProps = {
  cells: HeatmapCell[];            // Array of { gx, gy, intensity }
  gridSize: number;                // Grid cell size in % of viewport width
  width?: number;                  // Canvas width in px. Default: 400
  medianViewportWidth?: number;    // From server aggregation. Default: 375
  medianDocumentHeight?: number;   // From server aggregation. Default: 800
  maxOpacity?: number;             // Max cell opacity. Default: 0.7
  blurRadius?: number;             // Gaussian blur radius. Default: 20
  maxContainerHeight?: number;     // Scrollable container height. Default: 700
  className?: string;
  style?: React.CSSProperties;
};
```

#### `<SessionPlayer />`

Minimal session replay player with built-in controls (play/pause/seek/speed).

```ts
type SessionPlayerProps = {
  events: SessionEvent[];          // Ordered session events
  durationMs: number;              // Total session duration
  pageSequence: string[];          // Ordered list of visited pages
  pageLabels?: Record<string, string>; // Human-readable page names
  className?: string;
  style?: React.CSSProperties;
};
```

#### `useSessionPlayer(config)`

Headless hook for building custom replay UI. Returns `[state, controls]`.

```ts
// State
type SessionPlayerState = {
  playing: boolean;
  currentTime: number;
  playbackSpeed: number;       // 1x, 2x, 4x
  totalDuration: number;
  currentPage: string;
  visibleEvents: SessionEvent[];
  eventTimeline: SessionEvent[];
  viewport: { width: number; height: number };
  displayWidth: number;
  displayHeight: number;
};

// Controls
type SessionPlayerControls = {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (timeMs: number) => void;
  setSpeed: (speed: number) => void;
  cycleSpeed: () => void;      // Cycles through 1x -> 2x -> 4x
  skipToStart: () => void;
  skipToEnd: () => void;
};
```

#### `intensityToColor(value)`

Maps a normalized intensity (0-1) to an RGB string. Gradient: green -> yellow -> red.

---

## Server-Side Integration

### Database Schema (Prisma)

Add this model to your `schema.prisma`:

```prisma
model HeatmapEvent {
  id             String   @id @default(uuid())
  userId         String?
  page           String
  element        String?
  x              Int
  y              Int
  viewportWidth  Int
  viewportHeight Int
  documentHeight Int?
  sessionId      String?
  deviceInfo     String?
  eventType      String   @default("click") // click | scroll | rage_click | page_timing
  meta           Json?
  appVersion     String?
  createdAt      DateTime @default(now())

  @@index([page, createdAt])
  @@index([sessionId])
  @@index([eventType, page, createdAt])
  @@index([sessionId, createdAt])
}
```

### API Endpoints

The [example](./examples/nextjs-prisma) provides these endpoints:

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/heatmap` | Record events (single or batch, max 50) |
| `GET` | `/api/heatmap?page=/&gridSize=5` | Aggregated heatmap cells with median viewport |
| `GET` | `/api/heatmap/sessions?period=30` | List sessions with event counts |
| `GET` | `/api/heatmap/metrics?period=30` | Dashboard metrics (top pages, bounce rate, scroll depth, rage clicks, LCP) |
| `DELETE` | `/api/heatmap/cleanup?secret=...` | Cleanup old events (batch delete, cron-safe) |

### Event Types

| Type | Source Hook | Payload (`meta`) |
|------|-----------|------------------|
| `click` | `useHeatmapTracking` | `{ scrollY, pageHeight, timestamp }` |
| `rage_click` | `useHeatmapTracking` | `{ clickCount, radiusPx, durationMs }` |
| `scroll` | `useScrollDepthTracking` | `{ depth: 25 \| 50 \| 75 \| 100 }` |
| `page_timing` | `usePageTiming` | `{ ttfb, domLoaded, lcp }` |

---

## Advanced Usage

### SPA / Client-Side Routing

For frameworks with client-side routing (Next.js App Router, React Router), pass a `getPage` function:

```tsx
'use client';
import { usePathname } from 'next/navigation';

function AnalyticsProvider({ children }) {
  const pathname = usePathname();
  const getPage = () => pathname;

  useHeatmapTracking({ apiUrl: '/api/heatmap', getPage });
  useScrollDepthTracking({ apiUrl: '/api/heatmap', getPage });
  usePageTiming({ apiUrl: '/api/heatmap', getPage });

  return <>{children}</>;
}
```

### Sampling

For high-traffic apps, reduce load by sampling:

```tsx
useHeatmapTracking({
  apiUrl: '/api/heatmap',
  samplingRate: 0.1, // Track 10% of users
});
```

### Conditional Tracking

```tsx
useHeatmapTracking({
  apiUrl: '/api/heatmap',
  enabled: process.env.NODE_ENV === 'production',
});
```

### Custom Session Replay UI

```tsx
import { useSessionPlayer } from '@tma-heatmap/ui';

function MyCustomPlayer({ events, durationMs, pageSequence }) {
  const [state, controls] = useSessionPlayer({ events, durationMs, pageSequence });

  return (
    <div>
      <p>Time: {state.currentTime}ms / {state.totalDuration}ms</p>
      <p>Page: {state.currentPage}</p>
      <p>Events shown: {state.visibleEvents.length}</p>
      <button onClick={controls.togglePlay}>
        {state.playing ? 'Pause' : 'Play'}
      </button>
      <button onClick={controls.cycleSpeed}>
        Speed: {state.playbackSpeed}x
      </button>
      {/* Render your own canvas/visualization using state.visibleEvents */}
    </div>
  );
}
```

---

## Agent Integration Guide

Instructions for AI coding agents (Claude Code, Cursor, Copilot, etc.) to integrate tma-heatmap into an existing project.

### Prerequisites

- React 18+ project
- PostgreSQL database
- Prisma ORM (or adapt the schema for your ORM)

### Step-by-Step Integration

#### Step 1: Install Packages

```bash
npm install @tma-heatmap/tracker @tma-heatmap/ui
```

#### Step 2: Add Prisma Model

Add the `HeatmapEvent` model from the [Database Schema](#database-schema-prisma) section above to your `prisma/schema.prisma`. Then run:

```bash
npx prisma migrate dev --name add-heatmap-events
```

#### Step 3: Create API Route

Create `src/app/api/heatmap/route.ts` (Next.js App Router) based on the [example implementation](./examples/nextjs-prisma/src/app/api/heatmap/route.ts).

Key requirements:
- `POST` handler: accept single event or `{ events: [...] }` batch (limit 50)
- `GET` handler: aggregate clicks into grid cells using SQL `FLOOR(x * 100.0 / viewportWidth / gridSize)`
- Validate required fields: `page`, `x`, `y`, `viewportWidth`, `viewportHeight`
- Store `user-agent` header as `deviceInfo`
- Return `{ cells: [{ gx, gy, intensity }], medianViewportWidth, medianDocumentHeight }`

#### Step 4: Add Tracking Provider

Create a client component that wraps your app (or specific pages):

```tsx
'use client';

import { useHeatmapTracking, useScrollDepthTracking, usePageTiming } from '@tma-heatmap/tracker';
import { usePathname } from 'next/navigation'; // if using Next.js

export function HeatmapProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useHeatmapTracking({
    apiUrl: '/api/heatmap',
    getPage: () => pathname,
    enabled: process.env.NODE_ENV === 'production',
  });

  useScrollDepthTracking({
    apiUrl: '/api/heatmap',
    getPage: () => pathname,
  });

  usePageTiming({
    apiUrl: '/api/heatmap',
    getPage: () => pathname,
  });

  return <>{children}</>;
}
```

Add `<HeatmapProvider>` to your root layout.

#### Step 5: Build Admin Dashboard

Create an admin page that fetches aggregated data and renders the heatmap:

```tsx
// Fetch data
const res = await fetch(`/api/heatmap?page=${encodeURIComponent(page)}&gridSize=5`);
const data = await res.json();

// Render
<HeatmapCanvas
  cells={data.cells}
  gridSize={data.gridSize}
  width={400}
  medianViewportWidth={data.medianViewportWidth}
  medianDocumentHeight={data.medianDocumentHeight}
/>
```

#### Step 6: (Optional) Add Session Replay

Add the sessions API endpoint, then use `<SessionPlayer>`:

```tsx
<SessionPlayer
  events={sessionEvents}
  durationMs={session.durationMs}
  pageSequence={session.pages.split(', ')}
/>
```

#### Step 7: (Optional) Add Metrics & Cleanup

- **Metrics endpoint**: aggregates top pages, bounce rate, scroll depth, rage clicks, LCP p50
- **Cleanup endpoint**: cron-safe batch deletion of old events (protect with `CRON_SECRET`)

### Integration Checklist

- [ ] `@tma-heatmap/tracker` and `@tma-heatmap/ui` installed
- [ ] `HeatmapEvent` model added to Prisma schema, migration applied
- [ ] `POST /api/heatmap` endpoint accepts single + batch events
- [ ] `GET /api/heatmap` endpoint returns aggregated grid cells
- [ ] Tracking hooks added to client-side layout/provider
- [ ] `getPage` overridden for client-side routing (if applicable)
- [ ] Admin page renders `<HeatmapCanvas>` with server data
- [ ] Sampling configured for high-traffic pages (if applicable)
- [ ] Cleanup cron configured (if retaining data long-term)

---

## Project Structure

```
tma-heatmap/
├── packages/
│   ├── tracker/           # @tma-heatmap/tracker
│   │   └── src/
│   │       ├── useHeatmapTracking.ts    # Click tracking + rage detection
│   │       ├── useScrollDepthTracking.ts # Scroll milestones
│   │       ├── usePageTiming.ts         # Performance metrics
│   │       ├── send.ts                  # sendBeacon + fetch
│   │       ├── session.ts              # Session ID management
│   │       └── types.ts               # Shared types
│   └── ui/                # @tma-heatmap/ui
│       └── src/
│           ├── HeatmapCanvas.tsx       # Canvas heatmap renderer
│           ├── SessionPlayer.tsx       # Replay player component
│           ├── useSessionPlayer.ts     # Headless replay hook
│           ├── intensityToColor.ts     # Color gradient utility
│           └── types.ts               # Shared types
└── examples/
    └── nextjs-prisma/     # Complete reference implementation
        ├── prisma/schema.prisma
        └── src/app/api/heatmap/
            ├── route.ts              # POST (record) + GET (aggregate)
            ├── sessions/route.ts     # Session listing
            ├── metrics/route.ts      # Dashboard metrics
            └── cleanup/route.ts      # Data retention
```

## Development

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Type-check all packages
npm run typecheck
```

## Requirements

- Node.js >= 18
- React >= 18
- PostgreSQL (for server-side storage)

## License

[MIT](./LICENSE)
