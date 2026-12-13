import { memo, useState } from "react";
import { linkRegistry } from "../../data/linkRegistry";
import { ownership } from "../../utils/atlas/inspection";
import { Link } from "react-router-dom";
import { featuredYears, milestones } from "../../data/atlas/milestones";
import { formatYear, indexToYear, yearToIndex } from "../../utils/atlas/years";
import { politicalRelease } from "../../utils/atlas/politicalMap";

const figures = {
  "event--44": ["julius-caesar"],
  actium: ["cleopatra-vii", "augustus"],
  annexation: ["cleopatra-vii", "augustus"],
  "event--27": ["augustus"],
  "event-106": ["trajan"],
  "event-117": ["trajan"],
  "event-330": ["constantine-the-great"],
};

function EventStory({ event }) {
  const people = figures[event.id]?.map((slug) => linkRegistry.find((entry) => entry.id === `figure:${slug}`));
  return (
    <div>
      <h2>{event.title}</h2>
      <p>{event.summary}</p>
      {event.article && <Link to={event.article.path}>Read about {event.article.label}</Link>}
      {people && <p className="atlas-people">{people.map((person) => (
        <Link key={person.id} to={person.path}>{person.label}</Link>
      ))}</p>}
    </div>
  );
}

function TerritoryKey({ territory, selected, select }) {
  const { controller, region, relationships } = territory;
  const client = relationships.some((relation) => relation.kind === "client");
  return (
    <li>
      <button type="button" aria-pressed={selected?.kind === "region" && selected.id === region.id}
        onClick={() => select({ kind: "region", id: region.id })}>
        <span
          aria-hidden="true"
          className={client || !controller ? "atlas-swatch hatched" : "atlas-swatch"}
          style={{ backgroundColor: controller?.color ?? "#5b7f95" }}
        />
        <span>
          <strong>{region.name}</strong>
          {ownership(territory).filter((line) => line !== region.name).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </span>
      </button>
    </li>
  );
}

function Selection({ item, select, layers, chronology, state, seek }) {
  const { title, detail, record, city, kind, id } = item;
  const related = layers.events ? chronology.filter((event) =>
    event.year !== state.year && (kind === "region" ? event.regionId === id : city && event.site === city.site)
  ).sort((a, b) => Math.abs(a.index - yearToIndex(state.year)) - Math.abs(b.index - yearToIndex(state.year))).slice(0, 3) : [];
  return (
    <section className="atlas-selection" id="atlas-selection" aria-label="Selection" tabIndex={-1}>
      <button type="button" className="atlas-clear" aria-label="Clear selection" onClick={() => select(null)}>×</button>
      {kind === "event" ? <EventStory event={record} /> : (
        <>
          <h2>{title}</h2>
          <strong>{detail}</strong>
          <p>{record.historicalNotes} {kind === "city" && city.rule?.historicalNotes}</p>
          {record.confidence && <small>{record.confidence} confidence · </small>}
          <small><DateRange record={record} /></small>
        </>
      )}
      {kind !== "city" && city && layers.cities && (
        <button type="button" onClick={() => select({ kind: "city", id: city.site })}>Explore {city.name}</button>
      )}
      {kind !== "province" && city?.province && layers.provinces && (
        <button type="button" onClick={() => select({ kind: "province", id: city.province.province })}>
          Province · {city.province.name}
        </button>
      )}
      {related.length > 0 && (
        <>
          <h3>{kind === "region" ? "Related events" : "Events linked to this site"}</h3>
          {related.map((event) => (
            <button type="button" key={event.id} onClick={() => seek(event.index)}>
              {formatYear(event.year)} · {event.title}
            </button>
          ))}
        </>
      )}
    </section>
  );
}

function CoverageGap({ state, seek }) {
  const milestone = milestones.find((mark) => mark.index === yearToIndex(state.year));
  return (
    <>
      {!state.events.length && milestone && <h2>{milestone.title}</h2>}
      <p>No reviewed territorial coverage for {state.label}.</p>
      <h3>Explore mapped years</h3>
      <div className="atlas-mapped-years">
        {featuredYears.map((year) => (
          <button type="button" key={year} onClick={() => seek(yearToIndex(year))}>{formatYear(year)}</button>
        ))}
      </div>
    </>
  );
}

export function AtlasPanel({ state, playback, chronology, layers, selected, select }) {
  const { label, territories, events, provinces, cities } = state;
  return (
    <aside className="atlas-panel" aria-label="Historical context">
      <div className="atlas-date">Year-end · {label}</div>
      <div aria-live={playback.playing ? "off" : "polite"}>
        {selected && <Selection item={selected} select={select} state={state} layers={layers}
          chronology={chronology} seek={playback.seek} />}
      </div>
      <select className="atlas-event-picker" aria-label="Jump to event" value="" onFocus={playback.pause}
        onChange={(event) => playback.seek(Number(event.target.value))}>
        <option value="" disabled>Jump to an event</option>
        {chronology.map((event) => (
          <option key={event.id} value={event.index}>{formatYear(event.year)} · {event.title}</option>
        ))}
      </select>
      {layers.cities && cities.length > 0 && (
        <select className="atlas-event-picker" aria-label="Explore a settlement"
          value={selected?.kind === "city" ? selected.id : ""} onFocus={playback.pause}
          onChange={(e) => select({ kind: "city", id: e.target.value })}>
          <option value="" disabled>Explore a settlement</option>
          {cities.map((city) => <option key={city.site} value={city.site}>{city.name}</option>)}
        </select>
      )}
      {layers.events && selected?.kind !== "event" && events.map((event) => (
        <EventStory key={event.id} event={event} />
      ))}
      {!territories.length && <CoverageGap state={state} seek={playback.seek} />}
      {state.year < -338 && <p>Early Rome is shown as a settlement. Its borders remain uncertain.</p>}
      {layers.political && territories.length > 0 && (
        <>
          <h3>Political landscape</h3>
          <ul aria-label="Political legend">
            {territories.map((territory) => <TerritoryKey key={territory.id} territory={territory} selected={selected} select={select} />)}
          </ul>
          {layers.cities && cities.filter((city) => city.rule && city.name !== city.rule.controller.name).map((city) => (
            <p key={city.id}>{city.name} · {city.rule.controller.name}</p>
          ))}
          <p className="atlas-caution">Approximate spheres of power include dependencies. Unshaded land falls outside the mapped evidence.</p>
        </>
      )}
      {layers.provinces && provinces.length > 0 && (
        <>
          <h3>Selected provinces</h3>
          <div className="atlas-province-list">
            {provinces.map((unit) => (
              <button type="button" key={unit.id}
                aria-pressed={selected?.kind === "province" && selected.id === unit.province}
                onClick={() => select({ kind: "province", id: unit.province })}>{unit.name}</button>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}

function References({ records }) {
  const sources = [...new Set(records.flatMap((record) => record.sources))];
  return sources.map((source) => <a key={source.id} href={`#source-${source.id}`}>{source.title}</a>);
}

function DateRange({ record }) {
  return <span>Shown {formatYear(record.validFrom)}–{formatYear(indexToYear(record.end - 1))}</span>;
}

const HistoricalIndex = memo(function HistoricalIndex({ state }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="atlas-evidence" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Settlements and provinces · {state.label}</summary>
      {open && <div className="atlas-evidence-body">
        <p>These are selected reference sites. A point alone establishes neither ownership nor uninterrupted occupation.
          Gold diamonds locate a province by a related settlement, which may differ from its capital.</p>
        <div className="atlas-place-index">
          {state.cities.map((city) => (
            <section key={city.id}>
              <h3><a href={city.url}>{city.name}</a></h3>
              <DateRange record={city} />
              <p>{city.historicalNotes} {city.rule?.historicalNotes}</p>
              {city.rule && <References records={[city.rule]} />}
              <details>
                <summary>Location and credit</summary>
                <p>{city.title} · {city.coordinates[1].toFixed(3)}° N, {Math.abs(city.coordinates[0]).toFixed(3)}° {city.coordinates[0] < 0 ? "W" : "E"}.
                  {" "}{city.radius ? `Source accuracy radius ${city.radius} m.` : "Approximate city-scale point."}</p>
                <p>{city.creators.join(", ")}. {city.rights}</p>
              </details>
            </section>
          ))}
        </div>
        {state.provinces.map((unit) => (
          <section key={unit.id}>
            <h3>{unit.name}</h3>
            <DateRange record={unit} />
            <p>{unit.historicalNotes}</p>
            <References records={[unit]} />
          </section>
        ))}
      </div>}
    </details>
  );
});

function Source({ source }) {
  return (
    <li id={`source-${source.id}`}>
      <a href={source.url}>{source.title}</a> · {source.creator}. {source.locator}.
      {source.license && (
        <> <a href={source.licenseUrl}>{source.license}</a>. {source.changes}</>
      )}
    </li>
  );
}

export const Evidence = memo(function Evidence({ state }) {
  const records = state.territories.flatMap((rule) => [rule, ...rule.relationships]);
  const documentedGaps = state.gaps.filter((gap) => gap.sources);
  const holdings = state.cities.flatMap((city) => city.rule ? [city.rule] : []);
  const all = [...records, ...documentedGaps, ...state.events, ...state.campaigns, ...state.cities, ...holdings, ...state.provinces];
  const sources = [...new Set(all.flatMap((record) => record.sources))];
  if (!sources.length) return null;

  return (
    <>
      <HistoricalIndex state={state} />
      <details className="atlas-evidence">
        <summary>Sources and border uncertainty · {state.label}</summary>
        <div className="atlas-evidence-body">
          <p>Confidence describes political control. Outlines are approximate. Source dates are limited to the atlas period and include both endpoints.</p>
          {state.events.map((event) => (
            <p key={event.id}>Event evidence · <References records={[event]} /></p>
          ))}
          {[...state.territories, ...state.campaigns].map((rule) => {
            const shape = rule.feature.properties;
            const from = formatYear(shape.from);
            const through = formatYear(shape.through);
            return (
              <section key={rule.id}>
                <h3>{rule.region?.name ?? rule.name} · {rule.confidence} confidence</h3>
                <p>{rule.historicalNotes} {rule.relationships?.map((relation) => relation.historicalNotes).join(" ")}</p>
                <p>Shape from {shape.sourceName}, {from}{from !== through && `–${through}`} (line {shape.line}).</p>
                <References records={[rule, ...(rule.relationships ?? [])]} />
              </section>
            );
          })}
          {documentedGaps.map((gap) => (
            <p key={gap.id}>{gap.region.name} · {gap.historicalNotes}</p>
          ))}
          <h3>References</h3>
          <ol aria-label="References">{sources.map((source) => <Source key={source.id} source={source} />)}</ol>
          <a href={`/atlas/${politicalRelease}/manifest.json`}>Geographic data and processing record</a>
        </div>
      </details>
    </>
  );
});
