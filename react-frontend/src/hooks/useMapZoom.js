import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { camera, MAX_ZOOM, move } from "../utils/atlas/camera";

const screenSize = window.matchMedia?.("(max-width: 820px)");
function subscribe(callback) {
  screenSize?.addEventListener("change", callback);
  return () => screenSize?.removeEventListener("change", callback);
}

function relative(rect, x, y) {
  return [(x - rect.left) / rect.width, (y - rect.top) / rect.height];
}

function gesture(points, rect) {
  const [a, b = a] = points.values();
  return {
    center: relative(rect, (a.x + b.x) / 2, (a.y + b.y) / 2),
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

const arrows = { ArrowRight: [.35, .5], ArrowLeft: [.65, .5], ArrowUp: [.5, .65], ArrowDown: [.5, .35] };

export default function useMapZoom(frame) {
  const narrow = useSyncExternalStore(subscribe, () => Boolean(screenSize?.matches));
  const [current, setView] = useState(() => camera(narrow ? 2.6 : 1, narrow));
  const view = useMemo(() => move(current, narrow, 1), [current, narrow]);
  const pointers = useRef(new Map());
  const dragged = useRef(false);

  const wheel = useEffectEvent((event) => {
    if (!event.deltaY || event.metaKey) return;
    if (!event.ctrlKey && (event.deltaY > 0 ? view.scale === 1 : view.scale === MAX_ZOOM)) return;
    const rect = frame.current.getBoundingClientRect();
    const anchor = relative(rect, event.clientX, event.clientY);
    const delta = event.deltaY * (event.deltaMode ? 30 : event.ctrlKey ? 5 : 1);
    const factor = Math.exp(Math.max(-.55, Math.min(.55, -delta * .002)));
    event.preventDefault();
    setView((prev) => move(prev, narrow, factor, anchor));
  });

  useEffect(() => {
    const element = frame.current;
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [frame]);

  function zoom(factor) {
    setView(move(view, narrow, factor));
  }

  function reset() {
    setView(camera(1, narrow));
  }

  function keyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target !== event.currentTarget) return;
    if (event.key === "Home") reset();
    else if (event.key === "+" || event.key === "=") zoom(1.5);
    else if (event.key === "-") zoom(1 / 1.5);
    else if (Object.hasOwn(arrows, event.key)) setView(move(view, narrow, 1, undefined, arrows[event.key]));
    else return;
    event.preventDefault();
  }

  function down(event) {
    const points = pointers.current;
    if (event.button !== 0 || points.size >= 2) return;
    dragged.current = points.size > 0;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    // Capturing on the original shape preserves the click target on touch.
    event.target.setPointerCapture?.(event.pointerId);
  }

  function drag(event) {
    const points = pointers.current;
    const start = points.get(event.pointerId);
    if (!start) return false;
    const x = event.clientX, y = event.clientY;
    if (!dragged.current && Math.hypot(start.x - x, start.y - y) < 4) return true;
    dragged.current = true;
    const rect = event.currentTarget.getBoundingClientRect();
    const before = gesture(points, rect);
    points.set(event.pointerId, { x, y });
    const after = gesture(points, rect);
    const factor = before.distance && after.distance ? after.distance / before.distance : 1;
    setView((prev) => move(prev, narrow, factor, before.center, after.center));
    return true;
  }

  function release(event) {
    pointers.current.delete(event.pointerId);
  }

  return {
    view, zoom, reset, drag, dragged,
    bindings: {
      onKeyDown: keyDown, onPointerDown: down, onPointerUp: release,
      onPointerCancel: release, onLostPointerCapture: release,
    },
  };
}
