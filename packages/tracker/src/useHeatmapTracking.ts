'use client';

import { useEffect, useRef, useCallback } from 'react';
import type { HeatmapTrackerConfig, RageClickConfig, BatchConfig, TrackedEvent } from './types';
import { sendEvents } from './send';
import { getOrCreateSession } from './session';

const DEFAULT_API_URL = '/api/analytics/heatmap';
const DEFAULT_BATCH_SIZE = 10;
const DEFAULT_FLUSH_INTERVAL = 5000;
const DEFAULT_RAGE_RADIUS = 20;
const DEFAULT_RAGE_TIME_WINDOW = 1000;
const DEFAULT_RAGE_CLICK_COUNT = 3;

export type UseHeatmapTrackingOptions = HeatmapTrackerConfig & {
  /** Rage click detection config */
  rageClick?: RageClickConfig;

  /** Event batching config */
  batch?: BatchConfig;
};

/**
 * Tracks user clicks/taps for heatmap analysis.
 *
 * Features:
 * - Coordinates: pageX/pageY (scroll-safe)
 * - Batching: buffers events and flushes periodically
 * - Rage click detection: rapid clicks in same area
 * - Meta: scrollY, pageHeight, relative timestamp per event
 * - sendBeacon + fetch fallback for reliable delivery
 *
 * Framework-agnostic: uses `window.location.pathname` by default.
 * Override with `getPage` option for SPA routers.
 */
export function useHeatmapTracking(options: UseHeatmapTrackingOptions = {}) {
  const apiUrl = options.apiUrl ?? DEFAULT_API_URL;
  const samplingRate = options.samplingRate ?? 1.0;
  const enabled = options.enabled !== false;
  const getPage = options.getPage ?? (() => window.location.pathname);
  const externalSessionId = options.sessionId;

  const bufferSize = options.batch?.bufferSize ?? DEFAULT_BATCH_SIZE;
  const flushInterval = options.batch?.flushInterval ?? DEFAULT_FLUSH_INTERVAL;

  const rageRadius = options.rageClick?.radius ?? DEFAULT_RAGE_RADIUS;
  const rageTimeWindow = options.rageClick?.timeWindow ?? DEFAULT_RAGE_TIME_WINDOW;
  const rageClickCount = options.rageClick?.clickCount ?? DEFAULT_RAGE_CLICK_COUNT;

  const sessionRef = useRef<{ sessionId: string; sessionStart: number } | null>(null);
  const clickBufferRef = useRef<Array<{ x: number; y: number; t: number }>>([]);
  const eventBufferRef = useRef<TrackedEvent[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Flush buffered events
  const flush = useCallback(() => {
    const buffer = eventBufferRef.current;
    if (buffer.length === 0) return;

    const events = buffer.splice(0, buffer.length);
    const payload = events.length === 1 ? events[0] : { events };
    sendEvents(apiUrl, payload);
  }, [apiUrl]);

  // Queue an event for batched sending
  const queueEvent = useCallback((payload: TrackedEvent) => {
    eventBufferRef.current.push(payload);
    if (eventBufferRef.current.length >= bufferSize) {
      flush();
    }
  }, [flush, bufferSize]);

  // Session init
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    if (externalSessionId) {
      sessionRef.current = { sessionId: externalSessionId, sessionStart: Date.now() };
    } else {
      sessionRef.current = getOrCreateSession();
    }
  }, [enabled, externalSessionId]);

  // Main effect: event listeners + flush interval + cleanup
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    flushTimerRef.current = setInterval(flush, flushInterval);

    const handleInteraction = (e: MouseEvent) => {
      if (samplingRate < 1.0 && Math.random() > samplingRate) return;

      const x = e.pageX;
      const y = e.pageY;
      const page = getPage();

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;

      // Element selector
      const target = e.target as HTMLElement | null;
      let element: string | undefined;
      if (target) {
        if (target.id) {
          element = `#${target.id}`;
        } else if (target.className) {
          const classes = typeof target.className === 'string'
            ? target.className.split(' ').filter(Boolean).slice(0, 3).join('.')
            : '';
          element = classes ? `.${classes}` : target.tagName.toLowerCase();
        } else {
          element = target.tagName.toLowerCase();
        }
      }

      const session = sessionRef.current;
      const sessionId = session?.sessionId;
      const relativeTime = session?.sessionStart ? Date.now() - session.sessionStart : 0;

      // Queue click event
      queueEvent({
        page,
        element,
        x,
        y,
        viewportWidth,
        viewportHeight,
        documentHeight,
        sessionId,
        meta: {
          scrollY: window.scrollY,
          pageHeight: documentHeight,
          timestamp: relativeTime,
        },
      });

      // Rage click detection
      const now = Date.now();
      const buffer = clickBufferRef.current;
      buffer.push({ x, y, t: now });
      if (buffer.length > 10) buffer.shift();

      const nearby = buffer.filter(
        (c) => now - c.t <= rageTimeWindow && Math.sqrt((c.x - x) ** 2 + (c.y - y) ** 2) <= rageRadius
      );

      if (nearby.length >= rageClickCount) {
        sendEvents(apiUrl, {
          page,
          element,
          x,
          y,
          viewportWidth,
          viewportHeight,
          documentHeight,
          sessionId,
          eventType: 'rage_click',
          meta: {
            clickCount: nearby.length,
            radiusPx: rageRadius,
            durationMs: now - nearby[0].t,
          },
        });
        clickBufferRef.current = [];
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    // Only listen to 'click' — NOT 'touchend'.
    // On mobile, touchend fires even after scroll gestures (phantom clicks)
    // and also fires alongside click for taps (double-counting).
    window.document.addEventListener('click', handleInteraction, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', flush);

    return () => {
      window.document.removeEventListener('click', handleInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', flush);
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
      flush();
    };
  }, [samplingRate, enabled, flush, queueEvent, apiUrl, getPage, flushInterval, rageRadius, rageTimeWindow, rageClickCount]);
}
