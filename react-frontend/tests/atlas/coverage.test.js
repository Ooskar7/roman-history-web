import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { geoContains } from "d3-geo";
import { expect, test } from "vitest";
import { checkpoints } from "../../src/data/atlas/checkpoints";
import { prepareProvinceLines } from "../../src/utils/atlas/politicalMap";
import { forProjection, layerPath } from "../../src/utils/atlas/projection";
import { createResolver, resolveState } from "../../src/utils/atlas/resolveState";
import { validateAtlas } from "../../src/utils/atlas/validate";
import { indexToYear, YEAR_COUNT } from "../../src/utils/atlas/years";

const read = (file) => readFileSync(`public/atlas/${file}`);
const bytes = read("political-v2/territories.geojson");
const data = JSON.parse(bytes);
const atlas = validateAtlas(data.catalog, data);
const state = (year) => resolveState(atlas, year);
const holds = (year, id) => state(year).territories.some((r) => r.controllerId === id);
const at = (year, point) => state(year).territories
  .find((r) => geoContains(forProjection(r.feature.geometry), point))?.controllerId;
const city = (year, site) => state(year).cities.find((p) => p.site === site);
const units = (year) => state(year).provinces.map((p) => p.name);

test("the published data, geometry, credits and year lookups are reproducible", () => {
  const manifest = JSON.parse(read("political-v2/manifest.json"));
  expect(manifest.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
  expect(manifest.credit).toEqual(atlas.credit);
  for (const f of data.features) {
    expect(layerPath([f.geometry])).toMatch(/^M/);
  }
  for (let i = 0; i < YEAR_COUNT; i++) {
    const { cities, territories, events } = state(indexToYear(i));
    expect(cities.some((p) => p.site === "roma")).toBe(true);
    expect(territories.every((r) => r.start <= i && r.end > i && r.sources.length)).toBe(true);
    expect(events.every((e) => e.index === i && e.sources.length)).toBe(true);
  }
});

test("AWMC stays an independent dated line layer with one known empty feature", () => {
  const raw = read("awmc-200/provinces.geojson");
  expect(createHash("sha256").update(raw).digest("hex")).toBe("62789827619f774997aa494c0f3b0b985e761b0308786e02bcc35e5644bab11b");
  const lines = JSON.parse(raw);
  expect(prepareProvinceLines(lines).match(/M/g)).toHaveLength(80);
  lines.features[1].geometry.coordinates = [];
  expect(() => prepareProvinceLines(lines)).toThrow(/province/);
});

// The guide cites independent reading for each comparison. Require the
// underlying change to have dated evidence even when a polygon disappears.
test.each([
  [[-754, -753], -753, "italy"],
  [[-264], -264, "punic"],
  [[-242, -241], -241, "punic"],
  [[-31, -30], -30, "annexation"],
  [[105, 106, 270, 271, 275], 271, "dacia"],
  [[117, 118], 117, "trajan"],
  [[394, 395], 395, "empire"],
  [[438, 439], 439, "vandals"],
  [[475, 476], 476, "late"],
])("guide comparison %j links to dated evidence", (years, change, citation) => {
  const guide = checkpoints.find((entry) => entry.years.includes(change));
  expect(guide.years).toEqual(years);
  expect(new URL(guide.url).protocol).toBe("https:");
  const evidence = state(change).events.flatMap((event) => event.sources.map((s) => s.id));
  expect(evidence).toContain(citation);
});

test("early Rome and its neighbors do not acquire imperial institutions", () => {
  for (const y of [-754, -753, -509, -396]) {
    expect(city(y, "roma")).toBeTruthy();
    expect(holds(y, "rome")).toBe(false);
    expect(units(y)).toEqual([]);
  }
  expect(city(-396, "veii")).toBeTruthy();
  expect(state(-754).events[0].sourceIds).toContain("italy");
  expect(state(-753).events[0].summary).toMatch(/tradition/);
  expect(holds(-338, "rome")).toBe(true);
  expect(holds(-323, "alexander")).toBe(true);
  expect(holds(-322, "alexander")).toBe(false);
});

test("peninsular Italy and the western Sicilian peace use separate dated evidence", () => {
  for (const point of [[12.49, 41.89], [14.2, 41], [16.5, 40.5]]) expect(at(-264, point)).toBe("rome");
  expect(state(-264).events[0].summary).toMatch(/allies/);
  expect(at(-242, [12.55, 37.83])).toBe("carthage");
  expect(at(-241, [12.55, 37.83])).toBe("rome");
  expect(at(-241, [15.25, 37.12])).not.toBe("rome");
  expect(at(-147, [10, 36.8])).toBe("carthage");
  expect(at(-146, [10, 36.8])).toBe("rome");
  expect(city(-146, "carthage")).toBeUndefined();
  expect(units(-28)).toContain("Hispania Citerior");
  expect(units(-27)).toContain("Tarraconensis");
  expect(at(-31, [29, 30])).toBe("ptolemies");
  expect(at(-30, [29, 30])).toBe("rome");
  const egypt = (year) => state(year).territories.find((t) => t.regionId === "egypt");
  expect(egypt(-30).controlType).toBe("direct");
  expect(egypt(-30).geometryId).toBe(egypt(-31).geometryId);
});

test("Dacia and the eastern campaign distinguish provincial control and maximum reach", () => {
  const point = [22.8, 45.52];
  for (const year of [105, 271, 275]) {
    expect(at(year, point)).not.toBe("rome");
    expect(units(year)).not.toContain("Dacia");
  }
  for (const year of [106, 117, 270]) {
    expect(at(year, point)).toBe("rome");
    expect(units(year)).toContain("Dacia");
  }
  expect(state(106).provinces.find((unit) => unit.name === "Dacia").sourceIds).toContain("dacia");
  expect(state(271).events[0].summary).toMatch(/approximate/);
  expect(state(116).campaigns).toEqual([]);
  expect(state(117).campaigns[0].sourceIds).toContain("trajan");
  const ctesiphon = [44.58, 33.09];
  expect(geoContains(forProjection(state(117).campaigns[0].feature.geometry), ctesiphon)).toBe(true);
  expect(at(117, ctesiphon)).toBe("parthia");
  expect(state(118).campaigns).toEqual([]);
  expect(at(118, ctesiphon)).toBe("parthia");
});

test("the breakaway states disappear at different dates and imperial cities change names", () => {
  expect(at(270, [31.25, 30])).toBe("palmyra");
  expect(at(272, [31.25, 30])).toBe("rome");
  expect(at(273, [2.35, 48.85])).toBe("gallic");
  expect(at(274, [2.35, 48.85])).toBe("rome");
  expect(city(329, "byzantium")).toBeTruthy();
  expect(city(330, "byzantium")).toBeUndefined();
  expect(city(330, "constantinople")).toBeTruthy();
});

test("the two courts, Vandal capture and western endpoint have separate control assertions", () => {
  for (const point of [[12.49, 41.89], [29.45, 40.5]]) expect(at(394, point)).toBe("rome");
  expect(holds(394, "east")).toBe(false);
  expect(at(395, [12.49, 41.89])).toBe("west");
  expect(at(395, [29.45, 40.5])).toBe("east");
  expect(city(438, "carthage").rule.controllerId).toBe("west");
  expect(city(439, "carthage").rule.controllerId).toBe("vandals");
  expect(at(475, [12.49, 41.89])).toBe("west");
  expect(at(476, [29.45, 40.5])).toBe("east");
  expect(state(476).events[0].summary).toMatch(/Nepos/);
  expect(holds(476, "west")).toBe(false);
  expect(holds(476, "east")).toBe(true);
  expect(holds(476, "franks")).toBe(true);
});

test.each([
  ["bad coordinate", (c) => { c.places[0].coordinates[0] = 181; }, /settlement/],
  ["duplicate site", (c) => { c.places[1].site = "roma"; }, /Overlapping site/],
  ["overlapping names", (c) => { c.provinces[1].validUntil = -10; }, /Overlapping province/],
  ["missing anchor", (c) => { c.provinces[1].anchor = "missing"; }, /province/],
  ["bad article", (c) => { c.events[0].articleId = "event:missing"; }, /article/],
  ["missing event site", (c) => { c.events[0].site = "constantinople"; }, /event/],
])("rejects %s", (_, edit, error) => {
  const catalog = structuredClone(data.catalog);
  edit(catalog);
  expect(() => validateAtlas(catalog, data)).toThrow(error);
});

test("indexed snapshots agree with dated evidence in reverse across all years", () => {
  const resolve = createResolver(atlas);
  for (let index = YEAR_COUNT - 1; index >= 0; index--) {
    const year = indexToYear(index);
    const actual = resolve(year);
    const expected = state(year);
    const ids = (records) => records.map((r) => r.id);
    const keys = (value) => [
      value.year, value.label, ids(value.events), ids(value.provinces), ids(value.campaigns),
      value.territories.map((r) => [r.id, ...ids(r.relationships)]),
      value.cities.map((c) => [c.id, c.rule?.id, c.event?.id, c.province?.id]),
    ];
    expect(keys(actual)).toEqual(keys(expected));
  }
  expect(resolve(201).cities).toBe(resolve(202).cities);
  expect(resolve(200).cities).not.toBe(resolve(201).cities);
});
