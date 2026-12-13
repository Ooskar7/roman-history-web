import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import usePlayback from "../hooks/usePlayback";
import Timeline from "../components/HistoricalMapV2/Timeline";
import MapViewport from "../components/HistoricalMapV2/MapViewport";
import AtlasGuide from "../components/HistoricalMapV2/AtlasGuide";
import AtlasFullscreen from "../components/HistoricalMapV2/AtlasFullscreen";
import { AtlasPanel, Evidence } from "../components/HistoricalMapV2/AtlasPanel";
import useAtlasResource from "../hooks/useAtlasResource";
import { loadPhysicalMap } from "../utils/atlas/physicalMap";
import { loadPoliticalMap, loadProvinceLines } from "../utils/atlas/politicalMap";
import { inspect, initialLayers } from "../utils/atlas/inspection";
import { createResolver } from "../utils/atlas/resolveState";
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
  const resolve = useMemo(() => politics.data && createResolver(politics.data.atlas), [politics.data]);
  const state = useMemo(() => resolve?.(year), [resolve, year]);
  const boundaries = useAtlasResource(loadProvinceLines);
  const [layers, setLayers] = useState(initialLayers);
  const [selection, setSelection] = useState(null);
  const selected = useMemo(() => inspect(state, layers, selection), [state, layers, selection]);
  if (selection && !selected) setSelection(null);
  const showDivisions = layers.provinces && state?.year === 200;
  function select(key) {
    if (key) playback.pause();
    setSelection(key);
  }
  const credit = politics.data?.atlas.credit;
  const [expanded, setExpanded] = useState(false);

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

        <AtlasFullscreen expanded={expanded} exit={() => setExpanded(false)}>
          <Timeline playback={playback} />

          <div className="atlas-layout">
            <figure>
              {map ? (
                <MapViewport selected={selected} select={select} layers={layers} setLayers={setLayers}
                  map={map} state={state} pathFor={politics.data?.pathFor}
                  provinceLines={showDivisions && boundaries.data} expanded={expanded}
                  toggleFullscreen={() => setExpanded(!expanded)} />
              ) : (
                <div className="atlas-frame atlas-sheet" aria-busy={status === "loading"}>
                  {status === "loading" && <p role="status">Drawing the physical map…</p>}
                  {status === "error" && (
                    <div role="alert">
                      <p>The geographical data could not be loaded.</p>
                      <button type="button" onClick={retry}>Try again</button>
                    </div>
                  )}
                </div>
              )}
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
                  {layers.cities && state && <li><i className="atlas-key-city" />Settlement</li>}
                  {layers.provinces && state?.provinces.length > 0 && <li><i className="atlas-key-unit" />Province reference</li>}
                  {layers.events && state?.events.some((event) => event.site) && <li><i className="atlas-key-event" />Related site</li>}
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
            {state && <AtlasPanel selected={selected} select={select} layers={layers} state={state} playback={playback} chronology={politics.data.atlas.events} />}
          </div>
          {state && map && <AtlasGuide playback={playback} />}
          {state && <Evidence state={state} />}
          <p className="atlas-note">
            The atlas uses modern coastlines, lakes and rivers. Political outlines are approximate and may span many years.
          </p>
        </AtlasFullscreen>
      </Layout>
    </div>
  );
}
