import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { geoArea, geoContains, geoPath } from "d3-geo";
import { expect, test } from "vitest";
import { prepareMap } from "../../src/utils/atlas/physicalMap";
import { forProjection, HEIGHT, project, WIDTH } from "../../src/utils/atlas/projection";

const folder = "public/atlas/physical-v1";
const manifest = JSON.parse(readFileSync(`${folder}/manifest.json`, "utf8"));
const bytes = readFileSync(`${folder}/${manifest.asset}`);
const data = JSON.parse(bytes);
const byId = (id) => data.features.find((feature) => feature.id === id);

test("the pinned release contains only verified physical layers", () => {
  expect(data.release).toBe(manifest.release);
  expect(bytes.length).toBe(manifest.bytes);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(manifest.sha256);
  expect(data.features).toHaveLength(manifest.features);
  expect(manifest.sources.rivers.nullRecords).toEqual([461]);
  expect(byId("rivers-461")).toBeUndefined();
  expect(byId("tiber-899").properties.layer).toBe("rivers");
  for (const layer of ["land", "rivers", "lakes", "seas", "tiber"]) {
    const features = data.features.filter((f) => f.id.startsWith(`${layer}-`));
    expect(features).toHaveLength(manifest.sources[layer].regionalFeatures);
  }

  const paths = prepareMap(data);
  for (const path of [paths.land, paths.lakes, paths.rivers]) {
    expect(path).toMatch(/^M/);
    expect(path).not.toMatch(/NaN|Infinity/);
  }
  expect(paths.seas).toHaveLength(6);
  for (const { x, y } of paths.seas) {
    expect(x > 0 && x < WIDTH && y > 0 && y < HEIGHT).toBe(true);
  }
});

test("the crop never enters the viewport and the physical frame stays fixed", () => {
  const [west, south, east, north] = manifest.bounds;
  for (let i = 0; i <= 100; i++) {
    const x = WIDTH * i / 100;
    const y = HEIGHT * i / 100;
    for (const point of [[x, 0], [x, HEIGHT], [0, y], [WIDTH, y]]) {
      const [lon, lat] = project.invert(point);
      expect(lon > west && lon < east && lat > south && lat < north).toBe(true);
    }
  }

  // Whole islands including Great Britain, Ireland, Sardinia, Sicily, Crete and Cyprus.
  for (const id of [136, 137, 129, 131, 44, 46]) {
    const geometry = forProjection(byId(`land-${id}`).geometry);
    const [[left, top], [right, bottom]] = geoPath(project).bounds(geometry);
    expect(left > 0 && right < WIDTH && top > 0 && bottom < HEIGHT).toBe(true);
  }
  // Tiber, Danube, Euphrates, Tigris, Rhine and a Nile segment in Upper Egypt.
  for (const id of ["tiber-899", "rivers-167", "rivers-188", "rivers-399", "rivers-340", "rivers-48"]) {
    const [[left, top], [right, bottom]] = geoPath(project).bounds(byId(id).geometry);
    expect(left > 0 && right < WIDTH && top > 0 && bottom < HEIGHT).toBe(true);
  }
  const [x, y] = project(byId("seas-8").geometry.coordinates);
  expect(x).toBeCloseTo(741.39, 2);
  expect(y).toBeCloseTo(302.27, 2);
});

test("all released polygon rings face inward on the intended region after conversion", () => {
  for (const { geometry } of data.features) {
    if (!geometry.type.endsWith("Polygon")) continue;
    const projected = forProjection(geometry);
    expect(geoArea(projected)).toBeGreaterThan(0);
    expect(geoArea(projected)).toBeLessThan(2 * Math.PI);
  }
  const mainland = forProjection(byId("land-1381").geometry);
  for (const name of ["Mediterranean Sea", "Black Sea", "Caspian Sea", "Persian Gulf"]) {
    const sea = data.features.find((feature) => feature.properties.name === name);
    expect(geoContains(mainland, sea.geometry.coordinates)).toBe(false);
  }
});

test("synthetic polygon holes and disjoint islands survive without mutating input", () => {
  const geometry = {
    type: "MultiPolygon",
    coordinates: [
      [
        [[0, 0], [6, 0], [6, 6], [0, 6], [0, 0]],
        [[1, 1], [1, 3], [3, 3], [3, 1], [1, 1]],
      ],
      [[[8, 0], [9, 0], [9, 1], [8, 1], [8, 0]]],
    ],
  };
  const initial = structuredClone(geometry);
  const converted = forProjection(geometry);
  expect(geoContains(converted, [2, 2])).toBe(false);
  expect(geoContains(converted, [4, 4])).toBe(true);
  expect(geoContains(converted, [8.5, 0.5])).toBe(true);
  expect(geoContains(converted, [7, 0.5])).toBe(false);
  expect(geometry).toEqual(initial);
});

test("missing layers, wrong releases, duplicate IDs and malformed geometries are rejected", () => {
  const first = data.features[0];
  const replaceFirst = (geometry) => ({ ...data, features: [{ ...first, geometry }, ...data.features.slice(1)] });
  expect(() => prepareMap({ ...data, release: "old" })).toThrow(/release/);
  expect(() => prepareMap({ ...data, features: [first] })).toThrow(/layer/);
  expect(() => prepareMap({ ...data, features: [first, first] })).toThrow(/feature/);
  for (const geometry of [
    null, { type: "Point", coordinates: [0, 0] },
    { type: "Polygon", coordinates: [] },
    { type: "Polygon", coordinates: [[[0, 0], [1, 0], [0, 1], [1, 1]]] },
    { type: "Polygon", coordinates: [[[0, 0], [181, 0], [1, 1], [0, 0]]] },
    { type: "Polygon", coordinates: [[[0, 0], [1, NaN], [1, 1], [0, 0]]] },
  ]) {
    expect(() => prepareMap(replaceFirst(geometry))).toThrow(/feature/);
  }
});
