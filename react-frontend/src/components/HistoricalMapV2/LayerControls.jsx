import { useEffect, useRef, useState } from "react";
import { layerNames } from "../../utils/atlas/inspection";

export default function LayerControls({ layers, setLayers }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!menu.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function close(event) {
    if (open && event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      trigger.current.focus();
    }
  }

  return (
    <div className="atlas-layers" ref={menu} onKeyDown={close}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" ref={trigger} aria-expanded={open} aria-label="Layers" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5" />
        </svg>
        <b>Layers</b>
      </button>
      {open && (
        <div className="atlas-layer-options" role="group" aria-label="Map layers">
          {Object.entries(layerNames).map(([id, label]) => (
            <label key={id}>
              <input type="checkbox" checked={layers[id]}
                onChange={() => setLayers((prev) => ({ ...prev, [id]: !prev[id] }))} />
              {label}
            </label>
          ))}
          <small>Gold diamonds mark province reference sites. Boundary lines are available for 200 AD only.</small>
        </div>
      )}
    </div>
  );
}
