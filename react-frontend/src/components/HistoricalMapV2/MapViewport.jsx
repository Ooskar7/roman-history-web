import { useRef, useState } from "react";
import useMapZoom from "../../hooks/useMapZoom";
import AtlasMap from "./AtlasMap";
import MapControls from "./MapControls";

export default function MapViewport({ expanded, toggleFullscreen, ...props }) {
  const frame = useRef(null);
  const camera = useMapZoom(frame);
  const [fitted, setFitted] = useState(false);
  const { view, drag, bindings, reset, zoom } = camera;
  const detail = fitted && view.scale === 1;
  return (
    <>
      <MapControls camera={camera} expanded={expanded} toggleFullscreen={toggleFullscreen} />
      <div className="atlas-frame atlas-sheet" ref={frame} role="region" aria-label="Atlas map"
        aria-describedby="atlas-instructions" tabIndex={0} {...bindings} onPointerMove={drag}>
        <AtlasMap {...props} view={view} />
      </div>
      <div className="atlas-hint">
        <span id="atlas-instructions">Drag to pan · Pinch or scroll to zoom
          <span> · Keyboard: + / −, arrows and Home</span>
        </span>
        <button type="button" onClick={() => {
          if (detail) zoom(2.6);
          else reset();
          setFitted(!detail);
        }}>{detail ? "Show detail" : "Fit map"}</button>
      </div>
    </>
  );
}
