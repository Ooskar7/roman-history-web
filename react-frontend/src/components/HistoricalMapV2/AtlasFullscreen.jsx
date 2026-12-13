import { useLayoutEffect, useRef } from "react";

// Like the V1 lightbox, this fills the browser window. Keep the live map and
// timeline in place so neither the playback clock nor the camera is remounted.
export default function AtlasFullscreen({ expanded, exit, children }) {
  const root = useRef(null);
  const restore = useRef(null);
  useLayoutEffect(() => {
    if (!expanded) {
      restore.current?.focus({ preventScroll: true });
      restore.current = null;
      return;
    }
    const container = root.current;
    const trigger = container.querySelector(".atlas-expand");
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const outside = [];
    for (let node = container; node.parentElement; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling !== node && !sibling.inert) {
          outside.push(sibling);
          sibling.inert = true;
        }
      }
      if (node.parentElement === document.body) break;
    }
    container.scrollTop = 0;
    trigger.focus({ preventScroll: true });
    return () => {
      for (const sibling of outside) sibling.inert = false;
      document.body.style.overflow = overflow;
      restore.current = trigger;
    };
  }, [expanded]);

  function keyDown(event) {
    if (event.key === "Escape") exit();
    if (event.key !== "Tab") return;
    const controls = [...root.current.querySelectorAll(
      "button:enabled, select:enabled, input:enabled, a[href], summary, [tabindex='0']"
    )].filter((el) => !el.closest("details:not([open]) > :not(summary)"));
    const first = controls[0], last = controls.at(-1);
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  return (
    <div ref={root} className={expanded ? "atlas-expanded" : undefined}
      role={expanded ? "dialog" : undefined} aria-modal={expanded || undefined}
      aria-label={expanded ? "The Roman World" : undefined}
      onKeyDown={expanded ? keyDown : undefined}>
      {children}
    </div>
  );
}
