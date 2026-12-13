import { atlasLoader } from "./atlasLoader.js";
import { validGeometry } from "./geometry.js";
import { layerPath, project } from "./projection.js";

const release = "physical-v1";
const layers = {
  land: ["Polygon", "MultiPolygon"],
  rivers: ["LineString", "MultiLineString"],
  lakes: ["Polygon", "MultiPolygon"],
  seas: ["Point"],
};

export function prepareMap(data) {
  if (data?.type !== "FeatureCollection" || data.release !== release || !Array.isArray(data.features)) {
    throw new Error("Invalid physical atlas release");
  }
  const groups = { land: [], rivers: [], lakes: [], seas: [] };
  const ids = new Set();

  for (const { id, type, properties, geometry } of data.features) {
    const layer = properties?.layer;
    if (type !== "Feature" || !id || ids.has(id) || !Object.hasOwn(layers, layer) ||
        !layers[layer].includes(geometry?.type) || !validGeometry(geometry)) {
      throw new Error("Invalid physical atlas feature");
    }
    ids.add(id);
    if (layer === "seas") {
      if (typeof properties.name !== "string" || !properties.name.trim()) {
        throw new Error("Missing sea label");
      }
      const [x, y] = project(geometry.coordinates);
      groups.seas.push({ id, name: properties.name, x, y });
    } else {
      groups[layer].push(geometry);
    }
  }

  if (Object.values(groups).some((group) => !group.length)) {
    throw new Error("Missing physical atlas layer");
  }
  return {
    land: layerPath(groups.land),
    rivers: layerPath(groups.rivers),
    lakes: layerPath(groups.lakes),
    seas: groups.seas,
  };
}

export const loadPhysicalMap = atlasLoader(`/atlas/${release}/base.geojson`, prepareMap);
