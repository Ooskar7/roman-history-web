import SettlementLayer from "./SettlementLayer";
import PoliticalLayer from "./PoliticalLayer";
import { memo, useEffect, useState } from "react";
import { graticule, HEIGHT, WIDTH } from "../../utils/atlas/projection";

function Compass() {
  return (
    <g transform="translate(82 592)" className="atlas-compass" aria-hidden="true">
      <circle r="39" fill="none" />
      <circle r="35" fill="none" strokeWidth="3" strokeDasharray="1 3.58" />
      <circle r="31" fill="none" />
      {[45, 135, 225, 315, 0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle}) scale(${angle % 90 ? 0.62 : 1})`}>
          <path d="M-7 0 0-48 7 0" fill="#faf0cc" />
          <path d="M0-48 7 0H0Z" />
        </g>
      ))}
      <circle r="5" fill="#f3deaa" strokeWidth="2" />
      <text y="-53" textAnchor="middle" stroke="none">N</text>
    </g>
  );
}

// These adjustments affect lettering only, never the projected source data.
const lettering = {
  "North Atlantic Ocean": { lines: ["North Atlantic", "Ocean"], angle: -14, size: 15 },
  "Mediterranean Sea": { lines: ["Mediterranean", "Sea"], size: 12, dx: 21, dy: 29 },
  "Caspian Sea": { angle: 65, size: 10, dy: 7 },
  "Persian Gulf": { angle: 32, size: 8.5, dx: -5, dy: 9 },
  "North Sea": { lines: ["North", "Sea"], size: 11 },
};

function SeaLabel({ sea }) {
  const { lines = [sea.name], size = 12, angle = 0, dx = 0, dy = 0 } = lettering[sea.name] ?? {};
  return (
    <text
      transform={`translate(${sea.x + dx} ${sea.y + dy}) rotate(${angle})`}
      style={{ fontSize: `calc(${size}px * var(--detail))` }}
      textAnchor="middle"
    >
      {lines.map((line, index) => (
        <tspan key={line} x="0" dy={index ? "1.25em" : 0}>{line}</tspan>
      ))}
    </text>
  );
}

const Geography = memo(function Geography({ map }) {
  return (
    <>
      <defs>
        <radialGradient id="atlas-ocean">
          <stop stopColor="#92c4b8" />
          <stop offset="1" stopColor="#649c9b" />
        </radialGradient>
        <linearGradient id="atlas-paper" x2="0" y2="1">
          <stop stopColor="#d6b77f" />
          <stop offset=".46" stopColor="#f1dca8" />
          <stop offset="1" stopColor="#deb477" />
        </linearGradient>
        <path id="atlas-land" d={map.land} />
        <clipPath id="atlas-shore"><use href="#atlas-land" /></clipPath>
      </defs>
      <rect width={WIDTH} height={HEIGHT} fill="url(#atlas-ocean)" />
      <g className="atlas-coast" fill="none" strokeLinejoin="round" stroke="#e0e6bd">
        <use href="#atlas-land" strokeWidth="12" opacity=".16" />
        <use href="#atlas-land" strokeWidth="6" opacity=".38" />
        <use href="#atlas-land" fill="url(#atlas-paper)" stroke="#785535" strokeWidth="1.1" />
      </g>
      <path className="atlas-grid" d={graticule} fill="none" stroke="#624722" opacity=".28" strokeWidth=".8" strokeDasharray="3 4" />
    </>
  );
});

const WaterAndLabels = memo(function WaterAndLabels({ map, labels }) {
  return (
    <>
      <g className="atlas-waterways" pointerEvents="none" fill="none" stroke="#427e89" strokeLinecap="round" strokeLinejoin="round">
        <path d={map.rivers} clipPath="url(#atlas-shore)" strokeWidth="1.1" />
        <path d={map.lakes} fill="#7fb5ad" strokeWidth=".8" />
      </g>
      {labels && <g className="atlas-labels">
        {map.seas.map((sea) => <SeaLabel key={sea.id} sea={sea} />)}
      </g>}
    </>
  );
});

const AtlasMap = memo(function AtlasMap({ map, state, pathFor, provinceLines, view, layers, selected }) {
  // Composite one SVG during a gesture. Repaint the lettering and strokes
  // at the final scale once input settles, then release the compositor layer.
  const [settled, setSettled] = useState(view);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(view), 130);
    return () => clearTimeout(timer);
  }, [view]);
  const { scale } = settled;
  const subject = layers.political && state?.territories.length ? "Political map" : "Physical geography";
  return (
    <svg
      className="atlas-map"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{
        transform: `scale(${view.scale}) translate(${-100 * view.x / WIDTH}%, ${-100 * view.y / HEIGHT}%)`,
        willChange: view !== settled ? "transform" : undefined,
        "--detail": Math.min(1, 2 / scale),
        "--phone-detail": Math.min(1, 4 / scale),
        "--pen": Math.min(1, 1.5 / scale),
      }}
      role="img"
      aria-labelledby="atlas-title atlas-description"
    >
      <title id="atlas-title">{subject} of the Roman world{state && ` at the end of ${state.label}`}</title>
      <desc id="atlas-description">
        The Mediterranean basin, from Ireland and the Iberian Peninsula to the
        Caspian Sea and Persia, with North Africa, the Nile and the Near East.
        {layers.political && state?.territories.length
          ? "Approximate historical territories on modern geography. See the political legend for control and relationships."
          : "The map shows modern coastlines, rivers and lakes without political borders."}
      </desc>
      <Geography map={map} />
      {layers.political && state?.territories.length > 0 && (
        <PoliticalLayer territories={state.territories} campaigns={state.campaigns} pathFor={pathFor} labels={layers.labels}
          regionId={selected?.kind === "region" ? selected.id : null} />
      )}
      {provinceLines && (
        <path className="atlas-province-lines" d={provinceLines} clipPath="url(#atlas-shore)" />
      )}
      <WaterAndLabels map={map} labels={layers.labels} />
      {state && <SettlementLayer cities={state.cities} layers={layers} selected={selected} />}
      {view.scale === 1 && <Compass />}
    </svg>
  );
});

export default AtlasMap;
