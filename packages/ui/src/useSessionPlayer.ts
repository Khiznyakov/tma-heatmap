'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { SessionEvent, SessionPlayerConfig, SessionPlayerState, SessionPlayerControls } from './types';

const SPEED_STEPS = [1, 2, 4];

/**
 * Headless hook for session replay playback logic.
 *
 * Returns `state` (playing, currentTime, visibleEvents, etc.) and
 * `controls` (play, pause, seek, setSpeed) without any UI.
 *
 * Use this hook to build your own session player UI.
 */
export function useSessionPlayer(config: SessionPlayerConfig): [SessionPlayerState, SessionPlayerControls] {
  const { events, durationMs, pageSequence, pageLabels = {} } = config;

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const animFrameRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);

  const viewport = useMemo(() => {
    const first = events[0];
    return first
      ? { width: first.viewportWidth, height: first.viewportHeight }
      : { width: 375, height: 812 };
  }, [events]);

  const scale = useMemo(() => Math.min(1, 400 / viewport.width), [viewport.width]);
  const displayWidth = Math.round(viewport.width * scale);
  const displayHeight = Math.round(viewport.height * scale);

  const eventTimeline = useMemo(() => {
    if (events.length === 0) return [];
    const startTime = new Date(events[0].createdAt).getTime();
    return events.map((ev) => ({
      ...ev,
      relativeMs: new Date(ev.createdAt).getTime() - startTime,
    }));
  }, [events]);

  const totalDuration = durationMs || (eventTimeline.length > 0
    ? eventTimeline[eventTimeline.length - 1].relativeMs
    : 0);

  const visibleEvents = useMemo(
    () => eventTimeline.filter((ev) => ev.relativeMs <= currentTime),
    [eventTimeline, currentTime]
  );

  const currentPage = useMemo(() => {
    const last = [...visibleEvents].reverse().find((ev) => ev.eventType === 'click');
    return last?.page || pageSequence[0] || '';
  }, [visibleEvents, pageSequence]);

  // Playback loop
  const tick = useCallback(() => {
    const now = performance.now();
    const delta = now - lastTickRef.current;
    lastTickRef.current = now;
    setCurrentTime((prev) => {
      const next = prev + delta * playbackSpeed;
      if (next >= totalDuration) {
        setPlaying(false);
        return totalDuration;
      }
      return next;
    });
    animFrameRef.current = requestAnimationFrame(tick);
  }, [playbackSpeed, totalDuration]);

  useEffect(() => {
    if (playing) {
      lastTickRef.current = performance.now();
      animFrameRef.current = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(animFrameRef.current);
    }
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [playing, tick]);

  // Controls
  const play = useCallback(() => {
    if (currentTime >= totalDuration) setCurrentTime(0);
    setPlaying(true);
  }, [currentTime, totalDuration]);

  const pause = useCallback(() => setPlaying(false), []);

  const togglePlay = useCallback(() => {
    if (playing) {
      pause();
    } else {
      play();
    }
  }, [playing, play, pause]);

  const seek = useCallback((timeMs: number) => {
    setCurrentTime(Math.max(0, Math.min(timeMs, totalDuration)));
    setPlaying(false);
  }, [totalDuration]);

  const cycleSpeed = useCallback(() => {
    setPlaybackSpeed((s) => {
      const idx = SPEED_STEPS.indexOf(s);
      return SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    });
  }, []);

  const skipToStart = useCallback(() => { setCurrentTime(0); setPlaying(false); }, []);
  const skipToEnd = useCallback(() => { setCurrentTime(totalDuration); setPlaying(false); }, [totalDuration]);

  const state: SessionPlayerState = {
    playing,
    currentTime,
    playbackSpeed,
    totalDuration,
    currentPage,
    visibleEvents,
    eventTimeline,
    viewport,
    displayWidth,
    displayHeight,
  };

  const controls: SessionPlayerControls = {
    play,
    pause,
    togglePlay,
    seek,
    setSpeed: setPlaybackSpeed,
    cycleSpeed,
    skipToStart,
    skipToEnd,
  };

  return [state, controls];
}
