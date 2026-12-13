import { activeAt } from "./intervals.js";
import { formatYear, yearToIndex, YEAR_COUNT } from "./years.js";

export function nearbyEvents(events, year, radius = 1) {
  const index = yearToIndex(year);
  const distance = (event) => Math.abs(event.index - index);
  return events.filter((event) => distance(event) <= radius)
    .sort((a, b) => distance(a) - distance(b) || a.index - b.index);
}

// Resolve from validated evidence alone. Never infer control from the previous
// selection, a neighboring event, a client relationship or the source filename.
export function resolveState(atlas, year) {
  const index = yearToIndex(year);
  const active = (record) => activeAt(record, index);
  const relations = atlas.relationships.filter(active);
  const rules = new Map(atlas.control.filter(active).map((rule) => [rule.regionId, rule]));
  const territories = [];
  const gaps = [];
  for (const region of atlas.regions.values()) {
    const record = rules.get(region.id);
    if (!record || record.controlType === "unknown") {
      gaps.push(record ?? { region, controller: null, controlType: "unknown", historicalNotes: "Outside reviewed coverage." });
      continue;
    }
    territories.push({
      ...record,
      relationships: relations.filter((relation) => relation.regionId === region.id),
    });
  }
  const events = nearbyEvents(atlas.events, year, 0);
  const holdings = atlas.cityControl.filter(active);
  const provinces = atlas.provinces.filter(active);
  const cities = atlas.places.filter(active).map((place) => ({
    ...place,
    rule: holdings.find((rule) => rule.site === place.site),
    event: events.find((event) => event.site === place.site),
    province: provinces.find((unit) => unit.anchor === place.site),
  }));
  return {
    year, label: formatYear(year), territories, gaps, events, cities, provinces,
    campaigns: atlas.campaigns.filter(active),
  };
}

// Index evidence changes once per release. Adjacent years in the same interval
// can share the layer arrays, including while seeking backwards. Single-year
// events have two boundaries so markers disappear on the following tick.
export function createResolver(atlas) {
  const starts = new Uint16Array(YEAR_COUNT);
  for (const records of [atlas.control, atlas.relationships, atlas.places, atlas.cityControl, atlas.provinces, atlas.campaigns]) {
    for (const { start, end } of records) {
      starts[start] = start;
      if (end < YEAR_COUNT) starts[end] = end;
    }
  }
  for (const { index } of atlas.events) {
    starts[index] = index;
    if (index + 1 < YEAR_COUNT) starts[index + 1] = index + 1;
  }
  for (let i = 1; i < starts.length; i++) starts[i] ||= starts[i - 1];

  const snapshots = new Map();
  return (year) => {
    const key = starts[yearToIndex(year)];
    if (!snapshots.has(key)) snapshots.set(key, resolveState(atlas, year));
    const state = snapshots.get(key);
    return state.year === year ? state : { ...state, year, label: formatYear(year) };
  };
}
