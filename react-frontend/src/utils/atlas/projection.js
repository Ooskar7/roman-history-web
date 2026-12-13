import { geoConicEqualArea, geoGraticule, geoPath } from "d3-geo";

export const WIDTH = 1200;
export const HEIGHT = 680;

// All layers share a fixed Albers projection. Only the SVG viewport resizes.
export const project = geoConicEqualArea()
  .rotate([-22, 0])
  .center([0, 41])
  .parallels([30, 55])
  .scale(940)
  .translate([WIDTH / 2, 350]);

const path = geoPath(project).digits(2);
const grid = geoGraticule().extent([[-44, 8], [88, 67]]).step([10, 10]);
export const graticule = path(grid());

function reverseRings(rings) {
  return rings.map((ring) => [...ring].reverse());
}

// Regional RFC 7946 polygons use the opposite winding from D3's spherical
// convention. Reverse holes as well and leave the cached source untouched.
export function forProjection(geometry) {
  const { type, coordinates } = geometry;
  if (type === "Polygon") return { type, coordinates: reverseRings(coordinates) };
  if (type === "MultiPolygon") return { type, coordinates: coordinates.map(reverseRings) };
  return geometry;
}

export function layerPath(geometries) {
  return path({ type: "GeometryCollection", geometries: geometries.map(forProjection) });
}
