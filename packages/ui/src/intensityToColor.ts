/**
 * Maps a normalized intensity value (0-1) to an RGB string.
 * Gradient: green (cold) -> yellow (warm) -> red (hot).
 *
 * @param value - Normalized intensity between 0 and 1
 * @returns RGB string in "r, g, b" format for use in CSS `rgba()`
 */
export function intensityToColor(value: number): string {
  let r: number, g: number, b: number;
  if (value < 0.5) {
    const t = value * 2;
    r = Math.round(255 * t);
    g = Math.round(200 + 55 * t);
    b = 0;
  } else {
    const t = (value - 0.5) * 2;
    r = 255;
    g = Math.round(255 * (1 - t));
    b = 0;
  }
  return `${r}, ${g}, ${b}`;
}
