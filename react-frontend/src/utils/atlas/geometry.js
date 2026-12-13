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

export function validGeometry({ type, coordinates }) {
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
