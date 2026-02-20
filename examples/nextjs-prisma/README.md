# Next.js + Prisma Example

Reference integration of `@tma-heatmap/tracker` and `@tma-heatmap/ui` with Next.js App Router and Prisma ORM.

## Quick Start

1. Set up PostgreSQL and add `DATABASE_URL` to `.env`:

```bash
cp .env.example .env
# Edit .env with your database URL
```

2. Push the schema to your database:

```bash
npx prisma db push
```

3. Install dependencies and start:

```bash
npm install
npm run dev
```

4. Open `http://localhost:3000/admin` to see the heatmap dashboard.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/heatmap` | Record events (single or batch) |
| GET | `/api/heatmap?page=/&gridSize=5` | Aggregated heatmap cells |
| GET | `/api/heatmap/sessions` | List sessions |
| GET | `/api/heatmap/metrics` | Dashboard metrics |
| DELETE | `/api/heatmap/cleanup?secret=...` | Cleanup old events |

## Tracking Setup

Add tracking hooks to your root layout or app component:

```tsx
import { useHeatmapTracking, useScrollDepthTracking, usePageTiming } from '@tma-heatmap/tracker';

function TrackingProvider({ children }) {
  useHeatmapTracking({ apiUrl: '/api/heatmap' });
  useScrollDepthTracking({ apiUrl: '/api/heatmap' });
  usePageTiming({ apiUrl: '/api/heatmap' });
  return <>{children}</>;
}
```
