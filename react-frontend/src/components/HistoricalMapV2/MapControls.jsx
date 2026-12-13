import { MAX_ZOOM } from "../../utils/atlas/camera";

function Control({ label, path, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
    </button>
  );
}

function Laurel() {
  return (
    <svg viewBox="0 0 74 24" aria-hidden="true">
      <path d="M3 4Q29 23 71 15M18 13Q10 13 5 17Q14 19 18 13ZM29 16Q21 15 15 21Q25 22 29 16ZM41 18Q34 16 28 23Q36 23 41 18ZM54 18Q49 17 42 23Q50 23 54 18ZM19 13Q11 7 12 1Q18 6 19 13ZM30 16Q21 10 22 4Q31 9 30 16ZM42 18Q32 12 33 6Q42 11 42 18ZM54 18Q44 13 45 8Q53 11 54 18ZM66 16Q58 13 57 8Q64 10 66 16Z" />
    </svg>
  );
}

export default function MapControls({ year, camera, expanded, toggleFullscreen, children }) {
  const { view, reset, zoom } = camera;
  return (
    <div className="atlas-controls" role="group" aria-label="Map controls">
      <Control label="Zoom out" path="M5 12h14" disabled={view.scale <= 1} onClick={() => zoom(1 / 1.5)} />
      <span>{Math.round(view.scale * 100)}%</span>
      <Control label="Zoom in" path="M5 12h14M12 5v14" disabled={view.scale >= MAX_ZOOM} onClick={() => zoom(1.5)} />
      <Control label="Reset map view" path="M4 10a8 8 0 1 1 2 8M4 4v6h6" onClick={reset} />
      {year && <div className="atlas-cartouche" aria-hidden="true"><Laurel />{year}<Laurel /></div>}
      {children}
      <Control className="atlas-expand" label={expanded ? "Exit fullscreen" : "Fullscreen"}
        path={expanded ? "M3 8h5V3m8 0v5h5m0 8h-5v5M3 16h5v5" : "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"}
        onClick={toggleFullscreen} />
    </div>
  );
}
