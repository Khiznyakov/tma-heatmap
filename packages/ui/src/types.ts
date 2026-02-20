/** A single heatmap cell with grid coordinates and intensity */
export type HeatmapCell = {
  /** Grid X coordinate */
  gx: number;
  /** Grid Y coordinate */
  gy: number;
  /** Click/event intensity (count) */
  intensity: number;
};

/** Configuration for the HeatmapCanvas component */
export type CanvasConfig = {
  /** Grid cell size as percentage of viewport width. Default: 5 */
  gridSize: number;
  /** Canvas display width in pixels. Default: 400 */
  width?: number;
  /** Median viewport width from tracked events. Default: 375 */
  medianViewportWidth?: number;
  /** Median document height from tracked events. Default: 800 */
  medianDocumentHeight?: number;
  /** Max opacity for hottest cells. Default: 0.7 */
  maxOpacity?: number;
  /** Gaussian blur radius in pixels. Default: 20 */
  blurRadius?: number;
};

/** A session event for replay */
export type SessionEvent = {
  id: string;
  page: string;
  element: string | null;
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  documentHeight: number | null;
  eventType: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
};

/** Configuration for the SessionPlayer component */
export type SessionPlayerConfig = {
  events: SessionEvent[];
  durationMs: number;
  pageSequence: string[];
  pageLabels?: Record<string, string>;
};

/** State returned by useSessionPlayer hook */
export type SessionPlayerState = {
  playing: boolean;
  currentTime: number;
  playbackSpeed: number;
  totalDuration: number;
  currentPage: string;
  visibleEvents: (SessionEvent & { relativeMs: number })[];
  eventTimeline: (SessionEvent & { relativeMs: number })[];
  viewport: { width: number; height: number };
  displayWidth: number;
  displayHeight: number;
};

/** Controls returned by useSessionPlayer hook */
export type SessionPlayerControls = {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (timeMs: number) => void;
  setSpeed: (speed: number) => void;
  cycleSpeed: () => void;
  skipToStart: () => void;
  skipToEnd: () => void;
};
