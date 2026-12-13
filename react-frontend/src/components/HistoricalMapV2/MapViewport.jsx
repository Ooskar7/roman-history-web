import { useRef, useState } from "react";
import useMapZoom from "../../hooks/useMapZoom";
import { inspect } from "../../utils/atlas/inspection";
import AtlasMap from "./AtlasMap";
import MapControls from "./MapControls";
import LayerControls from "./LayerControls";

function targetKey(target) {
  const node = target.closest("[data-kind]");
  return node ? { kind: node.dataset.kind, id: node.dataset.id } : null;
}

function Tooltip({ hover, state, layers, view }) {
  if (!hover || hover.state !== state || hover.layers !== layers || hover.view !== view) return null;
  const item = inspect(state, layers, hover.key);
  if (!item) return null;
  const { x, y, width, height } = hover;
  const position = {
    left: Math.max(6, Math.min(x + 14, width - 244)),
    ...(y > height / 2 ? { bottom: height - y + 14 } : { top: y + 14 }),
  };
  return (
    <div className="atlas-tooltip" role="tooltip" style={position}>
      <strong>{item.title} · {state.label}</strong>
      {item.detail}
    </div>
  );
}

export default function MapViewport({ expanded, toggleFullscreen, select, setLayers, ...props }) {
  const frame = useRef(null);
  const camera = useMapZoom(frame);
  const [fitted, setFitted] = useState(false);
  const [hover, setHover] = useState(null);
  const { view, drag, bindings, reset, zoom, dragged } = camera;
  const { layers, state, selected } = props;
  const detail = fitted && view.scale === 1;

  function pointerMove(event) {
    if (drag(event) || event.pointerType === "touch") return setHover(null);
    const key = targetKey(event.target);
    if (!key) return setHover(null);
    const { left, top, width, height } = frame.current.getBoundingClientRect();
    setHover({ key, state, layers, view, width, height,
      x: event.clientX - left, y: event.clientY - top });
  }

  function click(event) {
    setHover(null);
    if (!dragged.current) select(targetKey(event.target));
  }

  return (
    <>
      <MapControls year={state?.label} camera={camera} expanded={expanded} toggleFullscreen={toggleFullscreen}>
        <LayerControls layers={layers} setLayers={setLayers} />
      </MapControls>
      <div className="atlas-frame atlas-sheet" ref={frame} style={{ aspectRatio: `${view.width} / ${view.height}` }}
        role="region" aria-label="Atlas map"
        aria-describedby="atlas-instructions" tabIndex={0} {...bindings} onPointerMove={pointerMove}
        onPointerLeave={() => setHover(null)} onClick={click}>
        <AtlasMap {...props} view={view} />
        <Tooltip hover={hover} state={state} layers={layers} view={view} />
      </div>
      {selected && (
        <div className="atlas-picked">
          <a href="#atlas-selection">{selected.title} · {selected.detail} ↓</a>
          <button type="button" onClick={() => select(null)} aria-label="Clear map selection">×</button>
        </div>
      )}
      <div className="atlas-hint">
        <span id="atlas-instructions">Drag to pan · Pinch or scroll to zoom
          <span> · Use + / −, arrows and Home</span>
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
