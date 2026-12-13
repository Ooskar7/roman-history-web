import { useState } from "react";
import { checkpoints } from "../../data/atlas/checkpoints";
import { formatYear, yearToIndex } from "../../utils/atlas/years";

export default function AtlasGuide({ playback }) {
  const [open, setOpen] = useState(false);

  function visit(event, year) {
    playback.seek(yearToIndex(year));
    const map = event.currentTarget.closest(".atlas-page").querySelector(".atlas-frame");
    map.focus({ preventScroll: true });
    map.scrollIntoView?.({ block: "center" });
  }

  return (
    <details className="atlas-evidence" onToggle={(event) => {
      setOpen(event.currentTarget.open);
      if (event.currentTarget.open) playback.pause();
    }}>
      <summary>Compare nine turning points</summary>
      {open && (
        <div className="atlas-evidence-body">
          <p>These comparisons cover selected places and dates. Each year shows the best available reconstruction for year-end.
            An unchanged outline can reflect a gap between sources. Layer choices stay in effect when you jump.</p>
          <div className="atlas-place-index atlas-comparisons">
            {checkpoints.map(({ title, years, note, source, url }) => (
              <section key={title}>
                <h3>{title}</h3>
                <div>
                  {years.map((year) => (
                    <button type="button" key={year} aria-current={year === playback.year ? "date" : undefined}
                      onClick={(event) => visit(event, year)}>{formatYear(year)}</button>
                  ))}
                </div>
                <p>{note}</p>
                <a href={url}>{source}</a>
              </section>
            ))}
          </div>
        </div>
      )}
    </details>
  );
}
