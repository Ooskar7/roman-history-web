import { geoCentroid } from "d3-geo";
import { atlasLoader } from "./atlasLoader";
import { validGeometry } from "./geometry";
import { forProjection, layerPath, project } from "./projection";
import { validateAtlas } from "./validate";

export const politicalRelease = "political-v2";

export const loadPoliticalMap = atlasLoader(
  `/atlas/${politicalRelease}/territories.geojson`,
  (collection) => {
    if (collection.release !== politicalRelease || !collection.checkedPairs?.length ||
        !collection.catalog?.provinces?.length || !collection.catalog.places?.length) {
      throw new Error("Missing historical atlas data");
    }
    const atlas = validateAtlas(collection.catalog, collection);
    // Project on first use, then reuse the same SVG strings in both directions.
    const cache = new Map();
    function pathFor(feature) {
      const { id, geometry, properties } = feature;
      if (!cache.has(id)) {
        const center = properties.labelPoint ?? geoCentroid(forProjection(geometry));
        cache.set(id, { d: layerPath([geometry]), center: project(center) });
      }
      return cache.get(id);
    }
    return { atlas, pathFor };
  },
);

// This independent AWMC snapshot is linework only. It never drives ownership.
export function prepareProvinceLines(collection) {
  // OBJECTID 324 is empty in the archive. Keep the download byte-identical.
  const lines = collection.features.filter(({ properties, geometry }) =>
    !(properties.OBJECTID === 324 && geometry.type === "LineString" && geometry.coordinates.length === 0)
  );
  if (collection.type !== "FeatureCollection" || collection.features.length !== 81 || lines.length !== 80 ||
      new Set(lines.map((line) => line.properties.OBJECTID)).size !== lines.length ||
      !lines.every(({ geometry }) => geometry.type === "LineString" && validGeometry(geometry))) {
    throw new Error("Invalid AD 200 province snapshot");
  }
  return layerPath(lines.map((line) => line.geometry));
}

export const loadProvinceLines = atlasLoader("/atlas/awmc-200/provinces.geojson", prepareProvinceLines);
