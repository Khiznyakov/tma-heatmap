/** Configuration for all tracking hooks */
export type HeatmapTrackerConfig = {
  /** API endpoint URL for sending events. Default: `/api/analytics/heatmap` */
  apiUrl?: string;

  /** Sampling rate 0-1 (1 = track all, 0.5 = track 50%). Default: 1.0 */
  samplingRate?: number;

  /** Enable/disable tracking. Default: true */
  enabled?: boolean;

  /**
   * Function to resolve the current page path.
   * Default: `() => window.location.pathname`
   *
   * Override for frameworks with client-side routing (e.g., Next.js `usePathname()`).
   */
  getPage?: () => string;

  /** Session ID strategy. Default: auto-generated and stored in sessionStorage */
  sessionId?: string;
};

/** Configuration for rage click detection */
export type RageClickConfig = {
  /** Max distance in pixels between clicks to count as "same spot". Default: 20 */
  radius?: number;

  /** Time window in ms to detect rapid clicks. Default: 1000 */
  timeWindow?: number;

  /** Number of clicks within radius+timeWindow to trigger rage click. Default: 3 */
  clickCount?: number;
};

/** Configuration for event batching */
export type BatchConfig = {
  /** Max events to buffer before flushing. Default: 10 */
  bufferSize?: number;

  /** Flush interval in ms. Default: 5000 */
  flushInterval?: number;
};

/** Scroll depth milestones to track */
export type ScrollMilestones = readonly number[];

/** A tracked heatmap event payload (sent to server) */
export type TrackedEvent = {
  page: string;
  element?: string;
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  documentHeight: number;
  sessionId?: string;
  eventType?: string;
  meta?: Record<string, unknown>;
};
