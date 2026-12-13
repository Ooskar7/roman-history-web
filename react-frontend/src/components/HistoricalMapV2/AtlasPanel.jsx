import { featuredYears, milestones } from "../../data/atlas/milestones";
import { formatYear, yearToIndex } from "../../utils/atlas/years";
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
        <div>{controller?.name ?? `Contested by ${claimants.map((c) => c.name).join(" and ")}`}</div>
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
      {milestone && <h2>{milestone.title}</h2>}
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

export function AtlasPanel({ state, seek }) {
  const { label, territories, gaps, events } = state;
  return (
    <aside className="atlas-panel" aria-label="Historical context">
      <div className="atlas-date">Year-end · {label}</div>
      {events.map(({ id, title, summary }) => (
        <div key={id}>
          <h2>{title}</h2>
          <p>{summary}</p>
        </div>
      ))}
      {!territories.length && <CoverageGap state={state} seek={seek} />}
      {territories.length > 0 && (
        <>
          <h3>Territorial control</h3>
          <ul aria-label="Political legend">
            {territories.map((territory) => <TerritoryKey key={territory.id} territory={territory} />)}
          </ul>
        </>
      )}
      {territories.length > 0 && gaps.length > 0 && <p>Unassigned areas include {gaps.map((gap) => gap.region.name).join(", ")}.</p>}
      {territories.length > 0 && <p className="atlas-caution">Borders are approximate. Unshaded land falls outside the mapped evidence.</p>}
    </aside>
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
  const sources = [...new Set([...records, ...documentedGaps, ...state.events].flatMap((record) => record.sources))];
  if (!sources.length) return null;

  return (
    <details className="atlas-evidence">
      <summary>Sources and border uncertainty · {state.label}</summary>
      <div className="atlas-evidence-body">
        <p>Confidence describes political control. All outlines are approximate. Source dates below include both endpoints.</p>
        {state.territories.map((rule) => {
          const shape = rule.feature.properties;
          const from = formatYear(shape.from);
          const through = formatYear(shape.through);
          return (
            <section key={rule.id}>
              <h3>{rule.region.name} · {rule.confidence} confidence</h3>
              <p>{rule.historicalNotes} {rule.relationships.map((relation) => relation.historicalNotes).join(" ")}</p>
              <p>Shape from {shape.sourceName}, {from}{from !== through && `–${through}`} (line {shape.line}).</p>
              {[...new Set([rule, ...rule.relationships].flatMap((r) => r.sources))].map((source) => (
                <a key={source.id} href={`#source-${source.id}`}>{source.title}</a>
              ))}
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
  );
}
