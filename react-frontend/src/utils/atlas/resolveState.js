import { activeAt } from "./intervals.js";
import { formatYear, yearToIndex } from "./years.js";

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
