import { MAX_ZOOM } from "../../utils/atlas/camera";

function Control({ label, path, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
    </button>
  );
}

export default function MapControls({ camera, expanded, toggleFullscreen, children }) {
  const { view, reset, zoom } = camera;
  return (
    <div className="atlas-controls" role="group" aria-label="Map controls">
      <Control label="Zoom out" path="M5 12h14" disabled={view.scale <= 1} onClick={() => zoom(1 / 1.5)} />
      <span>{Math.round(view.scale * 100)}%</span>
      <Control label="Zoom in" path="M5 12h14M12 5v14" disabled={view.scale >= MAX_ZOOM} onClick={() => zoom(1.5)} />
      <Control label="Reset map view" path="M4 10a8 8 0 1 1 2 8M4 4v6h6" onClick={reset} />
      {children}
      <Control className="atlas-expand" label={expanded ? "Exit fullscreen" : "Fullscreen"}
        path={expanded ? "M3 8h5V3m8 0v5h5m0 8h-5v5M3 16h5v5" : "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"}
        onClick={toggleFullscreen} />
    </div>
  );
}
