import { overlap, withInterval } from "./intervals.js";
import { yearToIndex } from "./years.js";
import { validGeometry } from "./geometry.js";

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function indexById(records, kind) {
  const index = new Map();
  for (const record of records) {
    requireValue(typeof record.id === "string" && record.id.trim() && !index.has(record.id),
      `Missing or duplicate ${kind} ID: ${record.id}`);
    index.set(record.id, record);
  }
  return index;
}

function reference(index, id, kind) {
  requireValue(index.has(id), `Missing ${kind}: ${id}`);
  return index.get(id);
}

function validateControl(records, overlaps) {
  // The ingestion script computes intersections before projection. Touching
  // boundaries are legal. An intersection matters only for concurrent control.
  for (const [i, record] of records.entries()) {
    for (let j = 0; j < i; j++) {
      const other = records[j];
      if (!overlap(record, other)) continue;
      const a = record.geometryId;
      const b = other.geometryId;
      const conflict = a && b && (a === b || overlaps.some((pair) => pair.includes(a) && pair.includes(b)));
      requireValue(record.regionId !== other.regionId && !conflict,
        `Overlapping control: ${record.id} and ${other.id}`);
    }
  }
}

export function validateAtlas(catalog, collection) {
  requireValue(collection?.type === "FeatureCollection" && collection.release === catalog.release &&
    Array.isArray(collection.overlaps), "Invalid political release");
  const sources = indexById(catalog.sources, "source");
  const credit = reference(sources, collection.credit?.id, "release credit");
  const regions = indexById(catalog.regions, "region");
  const entities = indexById(catalog.entities, "entity");
  const geometries = indexById(collection.features, "geometry");
  indexById([...catalog.control, ...catalog.relationships, ...catalog.events], "record");

  for (const source of sources.values()) {
    requireValue(source.title && source.creator && source.locator && source.url?.startsWith("https://"),
      `Incomplete citation: ${source.id}`);
  }
  for (const region of regions.values()) {
    requireValue(region.name, `Missing region name: ${region.id}`);
  }
  for (const entity of entities.values()) {
    requireValue(entity.name && /^#[a-f0-9]{6}$/i.test(entity.color), `Invalid entity: ${entity.id}`);
  }
  for (const { id, type, geometry, properties } of geometries.values()) {
    const source = reference(sources, properties?.sourceId, "geometry source");
    requireValue(source.license && source.licenseUrl && properties.line > 0 && properties.sourceName &&
      properties.precision === "approximate", `Missing geometry provenance: ${id}`);
    requireValue(yearToIndex(properties.from) <= yearToIndex(properties.through),
      `Invalid source dates: ${id}`);
    requireValue(type === "Feature" && ["Polygon", "MultiPolygon"].includes(geometry?.type) &&
      validGeometry(geometry), `Invalid geometry: ${id}`);
  }
  for (const pair of collection.overlaps) {
    requireValue(Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1] && pair.every((id) => geometries.has(id)), "Invalid overlap reference");
  }

  function cited(record) {
    requireValue(record.sourceIds?.length, `Missing evidence: ${record.id}`);
    return {
      ...record,
      region: reference(regions, record.regionId, "region"),
      sources: record.sourceIds.map((id) => reference(sources, id, "source")),
    };
  }

  function dated(record) {
    requireValue(["high", "medium", "low"].includes(record.confidence) && record.historicalNotes,
      `Missing confidence or notes: ${record.id}`);
    return withInterval(cited(record));
  }

  const control = catalog.control.map((record) => {
    const { id, controllerId, controlType, geometryId, claimantIds = [] } = record;
    const unassigned = ["unknown", "contested"].includes(controlType);
    requireValue(unassigned || ["polity", "direct"].includes(controlType), `Invalid control type: ${id}`);
    requireValue(unassigned ? controllerId === null : entities.has(controllerId), `Invalid controller: ${id}`);
    requireValue(controlType === "contested" ? new Set(claimantIds).size >= 2 : !claimantIds.length,
      `Invalid claimants: ${id}`);
    const feature = controlType === "unknown" && !geometryId ? null : reference(geometries, geometryId, "geometry");
    const assertion = dated(record);
    requireValue(!feature || assertion.sourceIds.includes(feature.properties.sourceId),
      `Missing shape citation: ${id}`);
    return {
      ...assertion,
      controller: entities.get(controllerId) ?? null,
      claimants: claimantIds.map((key) => reference(entities, key, "claimant")),
      feature,
    };
  });
  validateControl(control, collection.overlaps);

  const relationships = catalog.relationships.map((record) => {
    const relation = dated(record);
    requireValue(["client", "allied", "occupation", "influence"].includes(record.kind) &&
      record.subjectId !== record.counterpartId, `Invalid relationship: ${record.id}`);
    const subject = reference(entities, record.subjectId, "subject");
    const counterpart = reference(entities, record.counterpartId, "counterpart");
    const covered = control.filter((rule) => rule.regionId === record.regionId && rule.controllerId === subject.id)
      .reduce((years, rule) => years + Math.max(0, Math.min(rule.end, relation.end) - Math.max(rule.start, relation.start)), 0);
    requireValue(covered === relation.end - relation.start, `Relationship outside local control: ${record.id}`);
    return { ...relation, subject, counterpart };
  });

  const events = catalog.events.map((event) => ({ ...cited(event), index: yearToIndex(event.year) }));
  return { regions, control, relationships, events, credit };
}
