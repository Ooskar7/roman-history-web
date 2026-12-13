import { milestones } from "../../data/atlas/milestones";
import { FIRST_YEAR, formatYear, LAST_YEAR, yearToIndex, YEAR_COUNT } from "../../utils/atlas/years";
import { parseYear } from "../../utils/atlas/yearQuery";
import "./timeline.css";

function Icon({ path }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Step({ label, target, seek, path }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={target == null} onClick={() => seek(target)}>
      <Icon path={path} />
    </button>
  );
}

function YearEntry({ year, seek, pause }) {
  function submit(event) {
    event.preventDefault();
    const { number, era } = event.currentTarget.elements;
    const value = parseYear(`${era.value === "BC" ? "-" : ""}${number.value}`);
    if (value === null || number.value.startsWith("-")) {
      number.setCustomValidity(`Enter a year from 1 to ${era.value === "BC" ? -FIRST_YEAR : LAST_YEAR}.`);
      number.reportValidity();
      return;
    }
    seek(yearToIndex(value));
  }

  return (
    <form
      aria-label="Go to year"
      onSubmit={submit}
      onFocus={pause}
      onChange={(event) => event.currentTarget.elements.number.setCustomValidity("")}
    >
      <input type="text" name="number" aria-label="Year number" inputMode="numeric" placeholder="Year" required autoComplete="off" />
      <select aria-label="Era" name="era" defaultValue={year < 0 ? "BC" : "AD"}>
        <option>BC</option>
        <option>AD</option>
      </select>
      <button type="submit">Go</button>
    </form>
  );
}

function YearRange({ index, year, seek, pause }) {
  return (
    <div className="atlas-range">
      <div className="atlas-rail" style={{ "--progress": `${100 * index / (YEAR_COUNT - 1)}%` }} aria-hidden="true">
        {milestones.map((mark) => (
          <span
            key={mark.index}
            className={mark.index <= index ? "visited" : ""}
            style={{ left: `${100 * mark.index / (YEAR_COUNT - 1)}%` }}
          >
            <b>{mark.label}</b>
          </span>
        ))}
      </div>
      <input
        type="range"
        aria-label="Historical year"
        aria-valuetext={formatYear(year)}
        min="0"
        max={YEAR_COUNT - 1}
        step="1"
        value={index}
        onPointerDown={pause}
        onChange={(event) => seek(event.target.valueAsNumber, "scrub")}
        onPointerUp={pause}
        onKeyUp={pause}
        onBlur={pause}
      />
    </div>
  );
}

export default function Timeline({ playback }) {
  const { index, year, playing, speed, setSpeed, seek, pause, restart, toggle } = playback;
  const previous = milestones.findLast((mark) => mark.index < index);
  const next = milestones.find((mark) => mark.index > index);
  const current = milestones.find((mark) => mark.index === index);

  return (
    <section className="atlas-timeline" aria-label="Timeline">
      <div className="atlas-toolbar">
        <div className="atlas-year">
          <Step label="Previous year" target={index > 0 ? index - 1 : null} seek={seek} path="m15 5-7 7 7 7" />
          <strong aria-live={playing ? "off" : "polite"}>{formatYear(year)}</strong>
          <Step label="Next year" target={index < YEAR_COUNT - 1 ? index + 1 : null} seek={seek} path="m9 5 7 7-7 7" />
        </div>
        <div className="atlas-playback">
          <button type="button" className="atlas-play" onClick={toggle}>
            <Icon path={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 4v16l13-8z"} />
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" aria-label="Restart playback" title="Play from 754 BC" onClick={restart}>
            <Icon path="M4 10a8 8 0 1 1 1 7M4 4v6h6" />
          </button>
          <select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            {[1, 2, 5, 10].map((rate) => <option key={rate} value={rate}>{rate} yr/s</option>)}
          </select>
        </div>
        <div className="atlas-milestones">
          <Step label="Previous milestone" target={previous?.index} seek={seek} path="M5 5v14M19 5l-9 7 9 7" />
          <select
            aria-label="Milestones"
            value={current?.index ?? ""}
            onFocus={pause}
            onChange={(event) => seek(Number(event.target.value))}
          >
            <option value="" disabled>Milestones</option>
            {milestones.map((mark) => (
              <option key={mark.index} value={mark.index}>{mark.label} · {mark.title}</option>
            ))}
          </select>
          <Step label="Next milestone" target={next?.index} seek={seek} path="M19 5v14M5 5l9 7-9 7" />
        </div>
        <YearEntry key={year} year={year} seek={seek} pause={pause} />
      </div>
      <YearRange index={index} year={year} seek={seek} pause={pause} />
    </section>
  );
}
