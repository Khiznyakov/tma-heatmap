// Hooks
export { useHeatmapTracking } from './useHeatmapTracking';
export type { UseHeatmapTrackingOptions } from './useHeatmapTracking';

export { useScrollDepthTracking } from './useScrollDepthTracking';
export type { UseScrollDepthOptions } from './useScrollDepthTracking';

export { usePageTiming } from './usePageTiming';
export type { UsePageTimingOptions } from './usePageTiming';

// Utilities
export { sendEvents } from './send';
export { getOrCreateSession } from './session';

// Types
export type {
  HeatmapTrackerConfig,
  RageClickConfig,
  BatchConfig,
  ScrollMilestones,
  TrackedEvent,
} from './types';
