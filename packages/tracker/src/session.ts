const SESSION_ID_KEY = 'heatmap_session_id';
const SESSION_START_KEY = 'heatmap_session_start';

/**
 * Get or create a session ID stored in sessionStorage.
 * Returns { sessionId, sessionStart } for relative timestamps.
 */
export function getOrCreateSession(): { sessionId: string; sessionStart: number } {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return { sessionId: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`, sessionStart: Date.now() };
  }

  let sessionId = window.sessionStorage.getItem(SESSION_ID_KEY);
  if (!sessionId) {
    sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    window.sessionStorage.setItem(SESSION_ID_KEY, sessionId);
  }

  let sessionStart: number;
  const storedStart = window.sessionStorage.getItem(SESSION_START_KEY);
  if (storedStart) {
    sessionStart = Number(storedStart);
  } else {
    sessionStart = Date.now();
    window.sessionStorage.setItem(SESSION_START_KEY, String(sessionStart));
  }

  return { sessionId, sessionStart };
}
