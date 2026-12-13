import { expect, test } from "vitest";
import { camera, MAX_ZOOM, move } from "../../src/utils/atlas/camera";
import { WIDTH, HEIGHT } from "../../src/utils/atlas/projection";

test.each([true, false])("pinch follows a moving midpoint and is reversible (narrow %s)", (narrow) => {
  const view = camera(3, narrow);
  const a = [.3, .7], b = [.4, .6];
  const next = move(view, narrow, 2, a, b);
  expect(next.x + b[0] * next.width).toBeCloseTo(view.x + a[0] * view.width);
  expect(next.y + b[1] * next.height).toBeCloseTo(view.y + a[1] * view.height);
  const restored = move(next, narrow, .5, b, a);
  expect(restored.x).toBeCloseTo(view.x, 9);
  expect(restored.y).toBeCloseTo(view.y, 9);
});

test("camera clamps both edges, fits the whole atlas and keeps the center on resize", () => {
  const corner = move(camera(2, false), false, 100, [0, 1], [4, -4]);
  expect(corner.scale).toBe(MAX_ZOOM);
  expect(corner.x).toBe(0);
  expect(corner.y + corner.height).toBe(HEIGHT);
  expect(move(corner, false, .01)).toEqual({ x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 });
  expect(move(camera(3, true), false, 1)).toEqual(camera(3, false));
});
