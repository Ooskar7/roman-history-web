import { geoCentroid } from "d3-geo";
import catalog from "../../data/atlas/political.json";
import { atlasLoader } from "./atlasLoader";
import { forProjection, layerPath, project } from "./projection";
import { validateAtlas } from "./validate";

export const politicalRelease = catalog.release;

export const loadPoliticalMap = atlasLoader(
  `/atlas/${politicalRelease}/territories.geojson`,
  (collection) => {
    const atlas = validateAtlas(catalog, collection);
    const paths = new Map(collection.features.map(({ id, geometry }) => [id, {
      d: layerPath([geometry]),
      center: project(geoCentroid(forProjection(geometry))),
    }]));
    return { atlas, paths };
  },
);
