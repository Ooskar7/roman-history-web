export const layerNames = {
  political: "Political territories",
  provinces: "Province divisions",
  cities: "Cities",
  labels: "Geographical labels",
  events: "Historical events",
};
export const initialLayers = Object.fromEntries(Object.keys(layerNames).map((layer) => [layer, true]));

const relationLabels = {
  client: "Client of", allied: "Allied with", occupation: "Occupied by", influence: "Under the influence of",
};

export function ownership({ controller, relationships, claimants }) {
  return [
    controller?.name ?? `Contested by ${claimants.map((c) => c.name).join(" and ")}`,
    ...relationships.map(({ kind, counterpart }) => `${relationLabels[kind]} ${counterpart.name}`),
  ];
}

// Keep only stable keys in component state. Look up evidence again even if
// a shape or site persists through a change in ruler, name or administration.
export function inspect(state, layers, key) {
  if (!state || !key) return null;
  const { kind, id } = key;
  if (kind === "region" && layers.political) {
    const record = state.territories.find((t) => t.region.id === id);
    if (record) return { ...key, record, title: record.region.name, detail: ownership(record).join(" · ") };
  }
  if (kind === "province" && layers.provinces) {
    const record = state.provinces.find((unit) => unit.province === id);
    const city = state.cities.find((c) => c.site === record?.anchor);
    if (record) return { ...key, record, title: record.name, city,
      detail: city ? `Province · near ${city.name}` : "Province · no dated reference site" };
  }
  if (kind === "city" && layers.cities) {
    const city = state.cities.find((c) => c.site === id);
    if (city) return { ...key, record: city, title: city.name, city,
      detail: [city.rule?.controller.name, layers.provinces && city.province?.name].filter(Boolean).join(" · ") || "Settlement" };
  }
  if (kind === "event" && layers.events) {
    const record = state.events.find((e) => e.id === id);
    const city = state.cities.find((c) => c.site === record?.site);
    if (record) return { ...key, record, title: record.title, city, detail: `Related site · ${city.name}` };
  }
  return null;
}
