import { project, HEIGHT, WIDTH } from "../../utils/atlas/projection";

// Reserve space for markers before fitting text. A suppressed label remains
// available in the year's settlement index, even on a narrow phone.
function positionCities(cities) {
  const sites = cities.map((city) => {
    const [x, y] = project(city.coordinates);
    return { city, x, y };
  });
  const boxes = sites.map(({ x, y }) => [x - 6, y - 6, x + 6, y + 6]);
  // Reserve the fixed Mediterranean lettering south of Sicily.
  boxes.push([485, 450, 650, 485]);
  // Veii and Rome are closer than a marker diameter at this scale.
  for (const site of sites) {
    const { city, x, y } = site;
    const width = city.name.length * 7.5 + 6;
    const gap = city.event ? 13 : 9;
    const left = -width - gap;
    const candidates = [[gap, 0], [left, 0], [-width / 2, -18], [-width / 2, 18]];
    if (city.site === "lepcis") candidates.unshift([left, 0]);
    if (city.site === "veii") candidates.unshift([left - 5, -12]);
    for (const [dx, dy] of candidates) {
      const l = x + dx, r = l + width, t = y + dy - 9, b = t + 18;
      if (l < 0 || r > WIDTH || t < 0 || b > HEIGHT) continue;
      if (boxes.some(([x1, y1, x2, y2]) => x1 < r && x2 > l && y1 < b && y2 > t)) continue;
      boxes.push([l, t, r, b]);
      site.label = [dx + width / 2, dy];
      break;
    }
  }
  return sites;
}

export default function SettlementLayer({ cities }) {
  const sites = positionCities(cities);
  return (
    <g className="atlas-cities">
      {sites.map(({ city, x, y, label }) => (
        <g key={city.id} data-site={city.site} transform={`translate(${x} ${y})`}>
          <title>{city.name}{city.province && ` · ${city.province.name}`}</title>
          {city.event && <circle className="atlas-event-ring" r="9" />}
          {city.province
            ? <path d="M0 -6 6 0 0 6 -6 0Z" fill="#ffda79" />
            : <circle r={city.site === "roma" ? 5 : 3.6} fill="#fff5d5" />}
          <circle r="1.8" stroke="none" fill={city.rule?.controller.color ?? "#54291e"} />
          {label && <text x={label[0]} y={label[1]} dy=".34em" textAnchor="middle">{city.name}</text>}
        </g>
      ))}
    </g>
  );
}
