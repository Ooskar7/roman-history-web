import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import AtlasMap from "../components/HistoricalMapV2/AtlasMap";
import usePhysicalMap from "../hooks/usePhysicalMap";
import "../components/HistoricalMapV2/atlas.css";

function AtlasTitle() {
  return (
    <>
      <span className="atlas-kicker">Physical atlas</span>
      The Roman World
    </>
  );
}

export default function HistoricalMapV2Page() {
  const { status, map, retry } = usePhysicalMap();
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

        <figure>
          {map && (
            <div className="atlas-mobile">
              <span>{fit ? "Full extent" : "Scroll sideways to explore"}</span>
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
            aria-label="Physical map"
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
              {map && <AtlasMap map={map} />}
            </div>
          </div>
          <figcaption>
            <ul aria-label="Map legend">
              <li><span className="atlas-land" />Land</li>
              <li><span className="atlas-water" />Seas and lakes</li>
              <li>
                <svg viewBox="0 0 26 12" aria-hidden="true">
                  <path d="M1 10C7 -8 16 21 25 2" />
                </svg>
                Rivers
              </li>
            </ul>
            <span>Made with <a href="https://www.naturalearthdata.com/downloads/50m-physical-vectors/">Natural Earth</a></span>
          </figcaption>
        </figure>
        <p className="atlas-note">
          This preview uses modern physical geography. Coastlines, lakes and rivers may differ from those in antiquity.
        </p>
      </Layout>
    </div>
  );
}
