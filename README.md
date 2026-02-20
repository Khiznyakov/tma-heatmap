# tma-heatmap

Heatmap analytics toolkit for Telegram MiniApps and web applications. Track clicks, scroll depth, page timing, and rage clicks with zero framework lock-in.

## Packages

| Package | Description |
|---------|-------------|
| [`@tma-heatmap/tracker`](./packages/tracker) | Client-side tracking hooks (React) |
| [`@tma-heatmap/ui`](./packages/ui) | Headless visualization components (React) |

## Quick Start

```bash
npm install @tma-heatmap/tracker @tma-heatmap/ui
```

### Tracking (client-side)

```tsx
import { useHeatmapTracking, useScrollDepthTracking, usePageTiming } from '@tma-heatmap/tracker';

function App() {
  useHeatmapTracking({ apiUrl: '/api/heatmap' });
  useScrollDepthTracking({ apiUrl: '/api/heatmap' });
  usePageTiming({ apiUrl: '/api/heatmap' });

  return <div>Your app here</div>;
}
```

### Visualization

```tsx
import { HeatmapCanvas } from '@tma-heatmap/ui';

function HeatmapView({ cells }) {
  return (
    <HeatmapCanvas
      cells={cells}
      gridSize={5}
      width={400}
      medianViewportWidth={375}
      medianDocumentHeight={800}
    />
  );
}
```

## Features

- **Click tracking** with element selector capture
- **Rage click detection** (configurable radius, time window, click count)
- **Scroll depth milestones** (25/50/75/100%)
- **Page timing** (TTFB, DOM loaded, LCP)
- **Batched sending** with `sendBeacon` + `fetch` fallback
- **Headless canvas renderer** for heatmap visualization
- **Session replay player** with playback controls
- **Framework-agnostic** tracking (auto-detects page from `location.pathname`)
- **Sampling support** for high-traffic apps

## Examples

See [`examples/nextjs-prisma`](./examples/nextjs-prisma) for a complete Next.js + Prisma integration.

## License

MIT
