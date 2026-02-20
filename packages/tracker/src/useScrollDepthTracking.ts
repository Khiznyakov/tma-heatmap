'use client';

import { useEffect, useRef } from 'react';
import type { HeatmapTrackerConfig, ScrollMilestones } from './types';
import { sendEvents } from './send';

const DEFAULT_API_URL = '/api/analytics/heatmap';
const DEFAULT_MILESTONES = [25, 50, 75, 100] as const;

export type UseScrollDepthOptions = HeatmapTrackerConfig & {
  /** Depth milestones to track (percentage). Default: [25, 50, 75, 100] */
  milestones?: ScrollMilestones;

  /** Scroll event throttle in ms. Default: 200 */
  throttleMs?: number;
};

/**
 * Tracks scroll depth milestones.
 * Each milestone fires once per page view. Resets on page change.
 * Sends event with `eventType: "scroll"` and `meta: { depth }`.
 *
 * Framework-agnostic: uses `window.location.pathname` by default.
 */
export function useScrollDepthTracking(options: UseScrollDepthOptions = {}) {
  const apiUrl = options.apiUrl ?? DEFAULT_API_URL;
  const enabled = options.enabled !== false;
  const getPage = options.getPage ?? (() => window.location.pathname);
  const externalSessionId = options.sessionId;
  const milestones = options.milestones ?? DEFAULT_MILESTONES;
  const throttleMs = options.throttleMs ?? 200;

  const reachedRef = useRef<Set<number>>(new Set());
  const lastPageRef = useRef<string>('');

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let throttleTimer: ReturnType<typeof setTimeout> | null = null;

    const checkDepth = () => {
      const page = getPage();

      // Reset milestones on page change
      if (page !== lastPageRef.current) {
        lastPageRef.current = page;
        reachedRef.current = new Set();
      }

      const scrollY = window.scrollY;
      const viewportHeight = window.innerHeight;
      const scrollHeight = document.documentElement.scrollHeight;

      if (scrollHeight <= viewportHeight) return;

      const depth = Math.floor(((scrollY + viewportHeight) / scrollHeight) * 100);

      const sessionId = externalSessionId
        ?? window.sessionStorage?.getItem('heatmap_session_id')
        ?? undefined;

      for (const milestone of milestones) {
        if (depth >= milestone && !reachedRef.current.has(milestone)) {
          reachedRef.current.add(milestone);

          sendEvents(apiUrl, {
            page,
            x: 0,
            y: 0,
            viewportWidth: window.innerWidth,
            viewportHeight,
            documentHeight: scrollHeight,
            sessionId,
            eventType: 'scroll',
            meta: { depth: milestone },
          });
        }
      }
    };

    const handleScroll = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
        checkDepth();
      }, throttleMs);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (throttleTimer) clearTimeout(throttleTimer);
    };
  }, [enabled, apiUrl, getPage, externalSessionId, milestones, throttleMs]);
}
