import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { geoArea } from "d3-geo";
import { expect, test } from "vitest";
import catalog from "../../src/data/atlas/political.json";
import { forProjection } from "../../src/utils/atlas/projection";
import { activeAt, withInterval } from "../../src/utils/atlas/intervals";
import { nearbyEvents, resolveState } from "../../src/utils/atlas/resolveState";
import { validateAtlas } from "../../src/utils/atlas/validate";
import { compareYears, formatYear, indexToYear, stepYear, yearToIndex } from "../../src/utils/atlas/years";

const folder = `public/atlas/${catalog.release}`;
const manifest = JSON.parse(readFileSync(`${folder}/manifest.json`, "utf8"));
const bytes = readFileSync(`${folder}/${manifest.asset}`);
const collection = JSON.parse(bytes);
const atlas = validateAtlas(catalog, collection);
const regionAt = (year, id) => resolveState(atlas, year).territories.find((r) => r.regionId === id);

test("every timeline index round-trips without a year zero", () => {
  const years = Array.from({ length: 1230 }, (_, index) => indexToYear(index));
  expect(years.map(yearToIndex)).toEqual(years.map((_, i) => i));
  expect(new Set(years.map(formatYear)).size).toBe(1230);
  expect([years[0], years[753], years[754], years.at(-1)].map(formatYear))
    .toEqual(["754 BC", "1 BC", "1 AD", "476 AD"]);
  expect(stepYear(-1, 1)).toBe(1);
  expect(stepYear(1, -1)).toBe(-1);
  expect(compareYears(-1, 1)).toBe(-1);
  for (const year of [0, -755, 477, -1.5, NaN, "31", undefined]) {
    expect(() => resolveState(atlas, year)).toThrow(RangeError);
    expect(() => formatYear(year)).toThrow(RangeError);
  }
  for (const index of [-1, 1230, 0.5]) expect(() => indexToYear(index)).toThrow(RangeError);
});

test("year-end intervals are half-open across eras and at the final year", () => {
  const interval = withInterval({ validFrom: -1, validUntil: 2 });
  expect([-2, -1, 1, 2].map((year) => activeAt(interval, yearToIndex(year))))
    .toEqual([false, true, true, false]);
  expect(withInterval({ validFrom: 476, validUntil: 477 }).end).toBe(1230);
  for (const validUntil of [-1, -2, 0, 478, undefined]) {
    expect(() => withInterval({ validFrom: -1, validUntil })).toThrow(RangeError);
  }
});

test("the pinned archive selectors and released geometry retain exact source dates, credits and winding", () => {
  expect(manifest.release).toBe(catalog.release);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(manifest.sha256);
  expect(collection.credit).toEqual(catalog.sources.find((source) => source.id === "cliopatria"));
  expect(manifest.source.shapes).toHaveLength(collection.features.length);
  for (const { id, properties, geometry } of collection.features) {
    expect(manifest.source.shapes).toContainEqual({
      id, name: properties.sourceName, from: properties.from, through: properties.through,
    });
    expect(properties.line).toBeGreaterThan(0);
    expect(geoArea(forProjection(geometry))).toBeLessThan(2 * Math.PI);
  }
});

test("Actium precedes annexation. The Met chronology overrides Cliopatria's polity label", () => {
  const before = regionAt(-31, "egypt");
  const after = regionAt(-30, "egypt");
  expect(before.controllerId).toBe("ptolemies");
  expect(after.controllerId).toBe("rome");
  expect(after.controlType).toBe("direct");
  expect(after.sourceIds).toContain("annexation");
  expect(after.feature).toBe(before.feature);
  expect(after.feature.properties.sourceName).toBe("Ptolemaic Kingdom");
  expect(regionAt(-29, "egypt").controllerId).toBe("rome");
  expect(regionAt(-28, "egypt").controllerId).toBe("rome");
  expect(regionAt(-31, "roman-extent").geometryId).not.toBe(regionAt(-30, "roman-extent").geometryId);
  expect(regionAt(-30, "judea").controllerId).toBe("herodian");
  expect(regionAt(-30, "judea").relationships[0]).toMatchObject({ kind: "client", counterpartId: "rome" });
  expect(regionAt(-30, "nabataea").controllerId).toBe("nabataeans");
  expect(nearbyEvents(atlas.events, -30).map((event) => event.id)).toEqual(["annexation", "actium"]);
  expect(resolveState(atlas, -29).events).toEqual([]);
});

test("reverse lookup, sparse years and repeated seeks never borrow unsupported control", () => {
  const first = resolveState(atlas, -30);
  for (const year of [-32, -27, -754, 117, 476]) {
    const state = resolveState(atlas, year);
    expect(state.territories).toEqual([]);
    expect(state.gaps).toHaveLength(catalog.regions.length);
    expect(state.gaps.every((gap) => gap.controller === null)).toBe(true);
  }
  expect(resolveState(atlas, -30)).toEqual(first);
});

test("explicit unknown and contested fixtures do not assign an exclusive controller", () => {
  const fixture = structuredClone(catalog);
  Object.assign(fixture.control[0], { controllerId: null, controlType: "unknown", geometryId: null });
  const missing = resolveState(validateAtlas(fixture, collection), -31);
  expect(missing.gaps[0].region.id).toBe("egypt");
  Object.assign(fixture.control[0], {
    controlType: "contested", geometryId: "egypt-core", claimantIds: ["ptolemies", "rome"],
  });
  const disputed = resolveState(validateAtlas(fixture, collection), -31).territories[0];
  expect(disputed.controller).toBeNull();
  expect(disputed.claimants).toHaveLength(2);
});

test.each([
  ["overlapping dates", (data) => { data.control[0].validUntil = -29; }, /Overlapping control/],
  ["duplicate shape ownership", (data) => { data.control[0].geometryId = "rome-31"; }, /Overlapping control/],
  ["spatial conflict across IDs", (data) => { data.control[0].geometryId = "rome-30"; }, /Overlapping control/],
  ["duplicate ID", (data) => { data.entities.push(data.entities[0]); }, /duplicate/],
  ["dangling polity", (data) => { data.control[0].controllerId = "missing"; }, /controller/],
  ["dangling region", (data) => { data.control[0].regionId = "missing"; }, /region/],
  ["missing evidence", (data) => { data.control[0].sourceIds = []; }, /evidence/],
  ["missing source", (data) => { data.sources.pop(); }, /source/],
  ["dangling geometry", (data) => { data.control[0].geometryId = "none"; }, /geometry/],
  ["orphan client", (data) => { data.relationships[0].validFrom = -32; }, /outside local control/],
  ["bad event year", (data) => { data.events[0].year = 0; }, /Invalid atlas year/],
])("rejects %s", (_, change, error) => {
  const fixture = structuredClone(catalog);
  change(fixture);
  expect(() => validateAtlas(fixture, collection)).toThrow(error);
});

test("malformed political releases cannot silently become gaps", () => {
  const fixture = structuredClone(collection);
  fixture.features[0].geometry.coordinates[0][0][0] = 999;
  expect(() => validateAtlas(catalog, fixture)).toThrow(/geometry/);
  expect(() => validateAtlas(catalog, { ...collection, release: "stale" })).toThrow(/release/);
});
