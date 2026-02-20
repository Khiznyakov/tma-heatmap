'use client';

import { useRef, useEffect } from 'react';
import type { SessionPlayerConfig } from './types';
import { useSessionPlayer } from './useSessionPlayer';

export type SessionPlayerProps = SessionPlayerConfig & {
  /** Optional className for the root container */
  className?: string;

  /** Optional inline styles for the root container */
  style?: React.CSSProperties;
};

/**
 * Minimal session replay player with canvas click markers.
 *
 * For full control over UI, use `useSessionPlayer` hook directly
 * and render your own controls.
 *
 * This component provides basic play/pause/seek controls
 * with no external CSS framework dependencies.
 */
export function SessionPlayer(props: SessionPlayerProps) {
  const { className, style, ...config } = props;
  const [state, controls] = useSessionPlayer(config);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { playing, currentTime, playbackSpeed, totalDuration,
    currentPage, visibleEvents, displayWidth, displayHeight, viewport } = state;

  // Draw click markers
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = displayWidth;
    canvas.height = displayHeight;
    ctx.clearRect(0, 0, displayWidth, displayHeight);

    const recentWindow = 2000;
    for (const ev of visibleEvents) {
      if (ev.eventType !== 'click') continue;
      const sx = (ev.x / viewport.width) * displayWidth;
      const sy = (ev.y / (ev.documentHeight || viewport.height)) * displayHeight;
      const age = currentTime - ev.relativeMs;
      const opacity = age < recentWindow ? 1 - (age / recentWindow) * 0.7 : 0.3;
      const isRecent = age < 500;
      const radius = isRecent ? 8 + (1 - age / 500) * 6 : 6;

      ctx.beginPath(); ctx.arc(sx, sy, radius + 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${opacity * 0.2})`; ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${opacity * 0.8})`; ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`; ctx.fill();
    }

    // Page indicator
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, displayWidth, 24);
    ctx.fillStyle = '#fff';
    ctx.font = '11px monospace';
    const label = config.pageLabels?.[currentPage] || currentPage;
    ctx.fillText(label, 8, 16);
  }, [visibleEvents, currentTime, displayWidth, displayHeight, viewport, currentPage, config.pageLabels]);

  const fmt = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const progressPct = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  return (
    <div className={className} style={style}>
      {/* Canvas */}
      <div style={{
        position: 'relative',
        width: displayWidth,
        height: displayHeight,
        border: '1px solid #e5e7eb',
        borderRadius: 8,
        overflow: 'hidden',
        margin: '0 auto',
        background: '#f3f4f6',
      }}>
        <canvas ref={canvasRef} style={{ display: 'block' }} />
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
        <button onClick={controls.skipToStart} style={btnStyle} title="Start">
          &#x23EE;
        </button>
        <button onClick={controls.togglePlay} style={btnStyle} title={playing ? 'Pause' : 'Play'}>
          {playing ? '\u23F8' : '\u25B6'}
        </button>
        <button onClick={controls.skipToEnd} style={btnStyle} title="End">
          &#x23ED;
        </button>

        {/* Progress bar */}
        <div
          style={{ flex: 1, height: 6, background: '#e5e7eb', borderRadius: 3, cursor: 'pointer', position: 'relative' }}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = (e.clientX - rect.left) / rect.width;
            controls.seek(pct * totalDuration);
          }}
        >
          <div style={{ width: `${progressPct}%`, height: '100%', background: '#3b82f6', borderRadius: 3 }} />
        </div>

        <span style={{ fontSize: 11, color: '#6b7280', whiteSpace: 'nowrap' }}>
          {fmt(currentTime)} / {fmt(totalDuration)}
        </span>

        <button onClick={controls.cycleSpeed} style={btnStyle} title="Speed">
          x{playbackSpeed}
        </button>
      </div>

      {/* Info */}
      <div style={{ display: 'flex', gap: 8, marginTop: 8, fontSize: 11, color: '#6b7280' }}>
        <span>{visibleEvents.length}/{state.eventTimeline.length} events</span>
        <span>{config.pageSequence.length} pages</span>
      </div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  border: '1px solid #d1d5db',
  borderRadius: 6,
  background: '#fff',
  padding: '4px 8px',
  cursor: 'pointer',
  fontSize: 14,
  lineHeight: 1,
};
