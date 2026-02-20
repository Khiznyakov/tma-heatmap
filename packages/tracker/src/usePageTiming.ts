'use client';

import { useEffect, useRef } from 'react';
import type { HeatmapTrackerConfig } from './types';
import { sendEvents } from './send';

const DEFAULT_API_URL = '/api/analytics/heatmap';

export type UsePageTimingOptions = HeatmapTrackerConfig & {
  /** Delay in ms before collecting timing (wait for LCP to settle). Default: 3000 */
  collectDelay?: number;
};

/**
 * Collects page performance timing (TTFB, DOM loaded, LCP) and sends
 * as event with `eventType: "page_timing"`.
 * Fires once per unique page path.
 *
 * Framework-agnostic: uses `window.location.pathname` by default.
 */
export function usePageTiming(options: UsePageTimingOptions = {}) {
  const apiUrl = options.apiUrl ?? DEFAULT_API_URL;
  const enabled = options.enabled !== false;
  const getPage = options.getPage ?? (() => window.location.pathname);
  const externalSessionId = options.sessionId;
  const collectDelay = options.collectDelay ?? 3000;

  const sentRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const page = getPage();
    if (sentRef.current.has(page)) return;

    const timer = setTimeout(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;

      let lcp = 0;
      try {
        const lcpEntries = performance.getEntriesByType('largest-contentful-paint');
        if (lcpEntries.length > 0) {
          lcp = Math.round(lcpEntries[lcpEntries.length - 1].startTime);
        }
      } catch {
        // LCP not available in all browsers
      }

      const meta: Record<string, number> = {};
      if (navigation) {
        meta.ttfb = Math.round(navigation.responseStart - navigation.requestStart);
        meta.domLoaded = Math.round(navigation.domContentLoadedEventEnd - navigation.startTime);
      }
      if (lcp > 0) {
        meta.lcp = lcp;
      }

      if (Object.keys(meta).length === 0) return;

      sentRef.current.add(page);

      const sessionId = externalSessionId
        ?? window.sessionStorage?.getItem('heatmap_session_id')
        ?? undefined;

      sendEvents(apiUrl, {
        page,
        x: 0,
        y: 0,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        documentHeight: document.documentElement.scrollHeight,
        sessionId,
        eventType: 'page_timing',
        meta,
      });
    }, collectDelay);

    return () => clearTimeout(timer);
  }, [enabled, apiUrl, getPage, externalSessionId, collectDelay]);
}
