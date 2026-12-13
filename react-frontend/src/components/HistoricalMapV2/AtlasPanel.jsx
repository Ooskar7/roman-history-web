import { Link } from "react-router-dom";
import { featuredYears, milestones } from "../../data/atlas/milestones";
import { formatYear, indexToYear, yearToIndex } from "../../utils/atlas/years";
import { politicalRelease } from "../../utils/atlas/politicalMap";

const relationLabels = {
  client: "Client of",
  allied: "Allied with",
  occupation: "Occupied by",
  influence: "Under the influence of",
};

function TerritoryKey({ territory }) {
  const { controller, region, relationships, claimants } = territory;
  const client = relationships.some((relation) => relation.kind === "client");
  return (
    <li>
      <span
        aria-hidden="true"
        className={client || !controller ? "atlas-swatch hatched" : "atlas-swatch"}
        style={{ backgroundColor: controller?.color ?? "#5b7f95" }}
      />
      <div>
        <strong>{region.name}</strong>
        {controller?.name !== region.name && <div>{controller?.name ?? `Contested by ${claimants.map((c) => c.name).join(" and ")}`}</div>}
        {relationships.map(({ id, kind, counterpart }) => (
          <div key={id}>{relationLabels[kind]} {counterpart.name}</div>
        ))}
      </div>
    </li>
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

export function AtlasPanel({ state, playback, chronology }) {
  const { label, territories, events, provinces, cities } = state;
  return (
    <aside className="atlas-panel" aria-label="Historical context">
      <div className="atlas-date">Year-end · {label}</div>
      <select className="atlas-event-picker" aria-label="Jump to event" value="" onFocus={playback.pause}
        onChange={(event) => playback.seek(Number(event.target.value))}>
        <option value="" disabled>Jump to an event</option>
        {chronology.map((event) => (
          <option key={event.id} value={event.index}>{formatYear(event.year)} · {event.title}</option>
        ))}
      </select>
      {events.map(({ id, title, summary, article }) => (
        <div key={id}>
          <h2>{title}</h2>
          <p>{summary}</p>
          {article && <Link to={article.path}>Read about {article.label}</Link>}
        </div>
      ))}
      {!territories.length && <CoverageGap state={state} seek={playback.seek} />}
      {state.year < -338 && <p>Early Rome is shown as a settlement. Its borders remain uncertain.</p>}
      {territories.length > 0 && (
        <>
          <h3>Political landscape</h3>
          <ul aria-label="Political legend">
            {territories.map((territory) => <TerritoryKey key={territory.id} territory={territory} />)}
          </ul>
          {cities.filter((city) => city.rule && city.name !== city.rule.controller.name).map((city) => (
            <p key={city.id}>{city.name} · {city.rule.controller.name}</p>
          ))}
          <p className="atlas-caution">Approximate spheres of power include dependencies. Unshaded land falls outside the mapped evidence.</p>
        </>
      )}
      {provinces.length > 0 && (
        <>
          <h3>Selected provinces</h3>
          <p className="atlas-province-list">{provinces.map((unit) => unit.name).join(" · ")}</p>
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

function HistoricalIndex({ state }) {
  return (
    <details className="atlas-evidence">
      <summary>Settlements and provinces · {state.label}</summary>
      <div className="atlas-evidence-body">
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
      </div>
    </details>
  );
}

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

export function Evidence({ state }) {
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
}
