import { HEIGHT, WIDTH } from "./projection";

export const MAX_ZOOM = 8;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

// Keep the camera in projected units, independent of CSS pixels and dates.
// On narrow screens progressively open a taller window as the user zooms in.
export function camera(zoom, narrow, cx = WIDTH / 2, cy = HEIGHT / 2) {
  const scale = clamp(zoom, 1, MAX_ZOOM);
  const width = WIDTH / scale;
  const height = narrow ? Math.min(HEIGHT, width) : HEIGHT / scale;
  return {
    scale, width, height,
    x: clamp(cx - width / 2, 0, WIDTH - width),
    y: clamp(cy - height / 2, 0, HEIGHT - height),
  };
}

// The point under the previous gesture midpoint follows the new midpoint.
// Fractions of the viewport also work for wheel and keyboard anchors.
export function move(current, narrow, factor, from = [.5, .5], to = from) {
  const view = camera(current.scale, narrow, current.x + current.width / 2, current.y + current.height / 2);
  const next = camera(view.scale * factor, narrow);
  return camera(next.scale, narrow,
    view.x + from[0] * view.width + (.5 - to[0]) * next.width,
    view.y + from[1] * view.height + (.5 - to[1]) * next.height);
}
