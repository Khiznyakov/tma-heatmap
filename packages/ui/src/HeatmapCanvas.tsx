'use client';

import { useRef, useEffect, useMemo } from 'react';
import type { HeatmapCell, CanvasConfig } from './types';
import { intensityToColor } from './intensityToColor';

export type HeatmapCanvasProps = CanvasConfig & {
  /** Array of heatmap cells to render */
  cells: HeatmapCell[];

  /** Optional className for the container div */
  className?: string;

  /** Optional inline styles for the container div */
  style?: React.CSSProperties;

  /** Max container height for scrolling (px). Default: 700 */
  maxContainerHeight?: number;
};

/**
 * Headless canvas-based heatmap renderer.
 *
 * Draws semi-transparent colored cells using radial gradients on a canvas.
 * Normalizes intensity to 0-1 range based on max value.
 * Container is scrollable when content exceeds maxContainerHeight.
 *
 * No external CSS framework dependencies — style via className/style props.
 */
export function HeatmapCanvas({
  cells,
  gridSize,
  width = 400,
  medianViewportWidth = 375,
  medianDocumentHeight = 800,
  maxOpacity = 0.7,
  blurRadius = 20,
  className,
  style,
  maxContainerHeight = 700,
}: HeatmapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const maxIntensity = useMemo(
    () => Math.max(1, ...cells.map((c) => c.intensity)),
    [cells]
  );

  const canvasHeight = useMemo(() => {
    const ratio = medianDocumentHeight / medianViewportWidth;
    return Math.round(width * ratio);
  }, [width, medianViewportWidth, medianDocumentHeight]);

  const totalGridY = useMemo(() => Math.ceil(100 / gridSize), [gridSize]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = width;
    canvas.height = canvasHeight;

    ctx.clearRect(0, 0, width, canvasHeight);

    if (cells.length === 0) return;

    const cellW = (width * gridSize) / 100;
    const cellH = canvasHeight / totalGridY;

    for (const cell of cells) {
      const normalized = cell.intensity / maxIntensity;
      const centerX = (cell.gx + 0.5) * cellW;
      const centerY = (cell.gy + 0.5) * cellH;
      const radius = Math.max(cellW, cellH) + blurRadius;

      const gradient = ctx.createRadialGradient(
        centerX, centerY, 0,
        centerX, centerY, radius
      );

      const color = intensityToColor(normalized);
      const alpha = normalized * maxOpacity;

      gradient.addColorStop(0, `rgba(${color}, ${alpha})`);
      gradient.addColorStop(0.5, `rgba(${color}, ${alpha * 0.5})`);
      gradient.addColorStop(1, `rgba(${color}, 0)`);

      ctx.fillStyle = gradient;
      ctx.fillRect(
        centerX - radius,
        centerY - radius,
        radius * 2,
        radius * 2
      );
    }
  }, [cells, gridSize, width, canvasHeight, maxIntensity, totalGridY, maxOpacity, blurRadius]);

  return (
    <div
      className={className}
      style={{
        width,
        maxHeight: maxContainerHeight,
        overflowY: 'auto',
        overflowX: 'hidden',
        ...style,
      }}
    >
      <div style={{ position: 'relative', width, height: canvasHeight }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: 'auto', imageRendering: 'auto' }}
        />
      </div>
    </div>
  );
}
