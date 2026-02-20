/**
 * Send event data to the server.
 * Uses sendBeacon for reliability (works during page unload),
 * falls back to fetch with keepalive.
 */
export function sendEvents(apiUrl: string, payload: unknown): void {
  const body = JSON.stringify(payload);

  if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
    navigator.sendBeacon(apiUrl, body);
  } else {
    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  }
}
