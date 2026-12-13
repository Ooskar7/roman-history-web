import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import usePlayback from "../hooks/usePlayback";
import Timeline from "../components/HistoricalMapV2/Timeline";
import AtlasMap from "../components/HistoricalMapV2/AtlasMap";
import { AtlasPanel, Evidence } from "../components/HistoricalMapV2/AtlasPanel";
import useAtlasResource from "../hooks/useAtlasResource";
import { loadPhysicalMap } from "../utils/atlas/physicalMap";
import { loadPoliticalMap, loadProvinceLines } from "../utils/atlas/politicalMap";
import { resolveState } from "../utils/atlas/resolveState";
import "../components/HistoricalMapV2/atlas.css";

function AtlasTitle() {
  return (
    <>
      <span className="atlas-kicker">Historical atlas</span>
      The Roman World
    </>
  );
}

export default function HistoricalMapV2Page() {
  const playback = usePlayback();
  const { year } = playback;
  const { status, data: map, retry } = useAtlasResource(loadPhysicalMap);
  const politics = useAtlasResource(loadPoliticalMap);
  const state = useMemo(() => politics.data && resolveState(politics.data.atlas, year), [politics.data, year]);
  const boundaries = useAtlasResource(loadProvinceLines);
  const showDivisions = state?.year === 200;
  const credit = politics.data?.atlas.credit;
  const [fit, setFit] = useState(false);
  const viewport = useRef(null);

  useLayoutEffect(() => {
    const frame = viewport.current;
    if (map && !fit) frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
  }, [map, fit]);

  return (
    <div className="atlas-page">
      <Layout title={<AtlasTitle />}>
        <nav aria-label="Atlas navigation">
          <Link to="/">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 12H3m8-8-8 8 8 8" />
            </svg>
            Home
          </Link>
          <Link to="/historical-map">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2Zm7-2v16m6-14v16" />
            </svg>
            Historical Political Map
          </Link>
        </nav>

        <Timeline playback={playback} />

        <div className="atlas-layout">
          <figure>
            {map && (
              <div className="atlas-mobile">
                <span>
                  {state && <strong>{state.label} · </strong>}
                  {state?.territories.length === 0 ? "No mapped borders" : fit ? "Full extent" : "Scroll sideways"}
                </span>
                <button type="button" onClick={() => setFit(!fit)}>
                  {fit ? "Show detail" : "Fit map"}
                </button>
              </div>
            )}
            <div
              className="atlas-frame"
              aria-busy={status === "loading"}
              ref={viewport}
              role="region"
              aria-label="Atlas map"
              tabIndex={0}
            >
              <div className={map && !fit ? "atlas-sheet atlas-detail" : "atlas-sheet"}>
                {status === "loading" && <p role="status">Drawing the physical map…</p>}
                {status === "error" && (
                  <div role="alert">
                    <p>The geographical data could not be loaded.</p>
                    <button type="button" onClick={retry}>Try again</button>
                  </div>
                )}
                {map && <AtlasMap map={map} state={state} pathFor={politics.data?.pathFor} provinceLines={showDivisions && boundaries.data} />}
              </div>
            </div>
            <figcaption>
              <ul aria-label="Map legend">
                <li><span className="atlas-land" />Unshaded land</li>
                <li><span className="atlas-water" />Seas and lakes</li>
                <li>
                  <svg viewBox="0 0 26 12" aria-hidden="true">
                    <path d="M1 10C7 -8 16 21 25 2" />
                  </svg>
                  Rivers
                </li>
                {state && <li><i className="atlas-key-city" />Settlement</li>}
                {state?.provinces.length > 0 && <li><i className="atlas-key-unit" />Province reference</li>}
                {state?.events.some((event) => event.site) && <li><i className="atlas-key-event" />Related site</li>}
              </ul>
              <span>
                <a href="https://www.naturalearthdata.com/downloads/50m-physical-vectors/">Natural Earth</a>
                {state && <> · <a href="https://pleiades.stoa.org/">Pleiades</a> (<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>)</>}
                {credit && state.territories.length > 0 && (
                  <> · <a href={credit.url}>{credit.title}</a> (<a href={credit.licenseUrl}>{credit.license}</a>)</>
                )}
              </span>
              {showDivisions && boundaries.data && (
                <span>Province lines circa 200 AD · <a href="https://github.com/AWMC/geodata">AWMC</a> ·
                  {" "}© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> ·
                  {" "}<a href="/atlas/awmc-200/LICENSE.txt">ODbL 1.0</a> ·
                  {" "}<a href="/atlas/awmc-200/provinces.geojson">Download data</a>
                </span>
              )}
              {showDivisions && boundaries.status === "loading" && <span role="status">Loading provincial divisions…</span>}
              {showDivisions && boundaries.status === "error" && (
                <span role="alert">Province lines unavailable. <button onClick={boundaries.retry}>Retry province lines</button></span>
              )}
            </figcaption>
          </figure>
          {politics.status === "loading" && <p role="status">Loading territorial evidence…</p>}
          {politics.status === "error" && (
            <div className="atlas-panel" role="alert">
              <p>The historical layer could not be loaded.</p>
              <button type="button" onClick={politics.retry}>Retry historical layer</button>
            </div>
          )}
          {state && <AtlasPanel state={state} playback={playback} chronology={politics.data.atlas.events} />}
        </div>
        {state && <Evidence state={state} />}
        <p className="atlas-note">
          This preview uses modern physical geography. Coastlines, lakes and rivers may differ from those in antiquity.
        </p>
      </Layout>
    </div>
  );
}
