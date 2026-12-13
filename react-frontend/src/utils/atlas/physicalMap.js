import { layerPath, project } from "./projection.js";

const release = "physical-v1";
const layers = {
  land: ["Polygon", "MultiPolygon"],
  rivers: ["LineString", "MultiLineString"],
  lakes: ["Polygon", "MultiPolygon"],
  seas: ["Point"],
};

function validPoint(point) {
  return Array.isArray(point) && point.length === 2 &&
    point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90;
}

function validLine(line) {
  return Array.isArray(line) && line.length >= 2 && line.every(validPoint);
}

function validPolygon(rings) {
  return Array.isArray(rings) && rings.length > 0 && rings.every((ring) =>
    validLine(ring) && ring.length >= 4 &&
    ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]
  );
}

function validGeometry({ type, coordinates }) {
  if (!Array.isArray(coordinates) || !coordinates.length) return false;
  switch (type) {
    case "Point": return validPoint(coordinates);
    case "LineString": return validLine(coordinates);
    case "MultiLineString": return coordinates.every(validLine);
    case "Polygon": return validPolygon(coordinates);
    case "MultiPolygon": return coordinates.every(validPolygon);
    default: return false;
  }
}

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

async function fetchMap() {
  const response = await fetch(`/atlas/${release}/base.geojson`);
  if (!response.ok || !/^application\/(geo\+)?json\b/i.test(response.headers.get("content-type"))) {
    throw new Error("Physical atlas unavailable");
  }
  return prepareMap(await response.json());
}

// Share the request across StrictMode mounts and retain only projected output.
let mapPromise;
export function loadPhysicalMap() {
  mapPromise ??= fetchMap().catch((error) => {
    mapPromise = undefined;
    throw error;
  });
  return mapPromise;
}
