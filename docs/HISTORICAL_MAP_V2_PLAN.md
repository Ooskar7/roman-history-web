# Historical Political Map V2 — development plan

**Phase 7 · 13 December 2026 · Interactive atlas integrated on the feature branch and validated locally**

Base commit `65c21f1` on `develop`. Local branch `feature/historical-map-v2`. The initial investigation below describes the pre-V2 checkout. See the [physical map](#phase-2-results), [political pilot](#phase-3-results), [timeline](#phase-4-results), [expanded release](#phase-5-results), [interactive map](#phase-6-results) and [release checks](#phase-7-results) for the implemented scope. No deployment.

## Decision and feasibility

Build a separate, lazy-loaded `/historical-map-v2` page. Use React for state and SVG, D3 Geo for projection and path generation, and local, preprocessed GeoJSON. Start with Natural Earth physical geography. Pilot **Cliopatria** for political reconstructions, cross-check Roman snapshots against **AWMC**, and use curated **Pleiades** records for places. Use the interactive atlas as the sole map on the home page.

All **1,230 years** are selectable. The evidence supports a much smaller number of distinct political reconstructions. For example, a single Cliopatria Republic record spans 500–338 BC, across several expected changes. Its Roman Kingdom series begins in 750 BC. Even a detailed source for a conquest may establish a change of government without locating the frontier. Show dated evidence, explicitly bounded reconstructions and unknowns side by side. Do not tween borders, extend isolated snapshots indefinitely or turn V1 artwork into geometry.

**Release status** — the interactive atlas is the only map. Bookmarks for `/historical-map` redirect to `/historical-map-v2` with the query string and fragment preserved. The ten milestone dates and titles now live in [atlas data](../react-frontend/src/data/atlas/milestones.js). The static viewer, descriptions and PNGs were retired after Phase 7. Earlier phase reports describe the code as it existed at the time. No push, merge, hosted preview or production deployment was performed during Phase 7. See the [outstanding checks](#phase-7-results) before approving a release.

[Baseline](#baseline-on-the-existing-checkout) · [Datasets](#2-dataset-investigation) · [Architecture](#3-architecture-decisions) · [Data model](#4-data-contracts-and-chronology) · [Rendering](#5-geography-ingestion-and-presentation) · [Testing](#6-verification-and-historical-checks) · [Roadmap](#7-implementation-roadmap) · [Contributing](#8-contributor-workflow-and-remaining-risks)

## 1. Repository and baseline

Paths below are relative to [react-frontend](../react-frontend/) unless marked otherwise.

- [App.jsx](../react-frontend/src/App.jsx) uses BrowserRouter and eager page imports under StrictMode. [HomePage](../react-frontend/src/pages/HomePage.jsx) links to `/historical-map`. The app uses JS/JSX modules, React 19, React Router 7, Vite 8, react-markdown 10, global CSS, local hooks and ESLint 9 with React hooks/refresh rules. No GIS library, UI test runner, checked-in Vercel rewrite or GitHub Actions workflow was found.
- `HistoricalMapPage` stores one stage index, initially 0. Ten local objects supply ID, signed year, label, title, image, narrative, Roman status and key regions. Map components comprise a labelled range (0–9, equal spacing, accessible value text), image viewer with per-image error placeholder, synchronized aside and three-swatch legend. No geographical coordinates or API requests. Both year formatters would render zero as AD. Guard V2 inputs before formatting.
- [ExpandableImage and ImageLightbox](../react-frontend/src/components/common/) provide a button, caption, modal role, Escape, backdrop and close button, scroll lock and effect cleanup. ClickableImage re-exports ExpandableImage. Keep article and V1 image logic intact. Reuse the interaction conventions for a live SVG with focus management.
- Inspected all ten PNGs at thumbnail scale. Each is 1672 × 941, together about 31 MiB on disk. They share mottled parchment, teal water, fine coast ink, serif labels, rusty red Roman areas and a plum eastern administration. Detail and silhouettes vary. [index.css](../react-frontend/src/index.css) adds cream cards, sepia, brown trim, a map background, two columns collapsing at 820 px and horizontally scrolling marks. Keep the visual vocabulary, with original textures and a single stable coastline.
- [periodApi.js](../react-frontend/src/api/periodApi.js) uses `VITE_API_BASE_URL` and fetch. PeriodsPage loads periods, events and figures together for ranked global search, highlighting and filters. PeriodDetailPage loads the period and its events and figures, with local search. Event and figure pages load detail, parent and siblings for ArticleNavigation. [ArticleRenderer](../react-frontend/src/components/ArticleRenderer.jsx) runs autoLinkContent against linkRegistry, protects existing Markdown and self-links, uses Router links internally and expandable lazy images.
- [Spring services](../backend/src/main/java/com/romanempire/backend/service/) hold period, event and figure lists in Java and read Markdown from classpath resources. The checked-in [POM](../backend/pom.xml) has web and test starters. No PostgreSQL dependency is needed for this path. Preserve the existing API. Resolve optional article IDs against real content before linking to `/period/:id`, `/event/:id` or `/figure/:id`. A registry string alone cannot establish that an article exists.
- **Date discrepancy** — V1 starts with “Foundation of Rome” in 754 BC. Period 1 and event 2 use 753 BC, while event 1 is the deposition of Amulius in 754 BC. Preserve the 754 BC milestone as foundation-era context and distinguish the traditional date. Never shift every BC date to reconcile this.

### Baseline on the existing checkout

Used installed dependencies, Node 22.20.0, npm 10.9.3 and Java 21.0.11. The starting working tree was clean. The repository ignores `docs/`, so track only this requested document explicitly.

| Working directory | Command | Observed result |
| --- | --- | --- |
| react-frontend | `npm test` | Passed both existing Node strict-assertion scripts, autoLinkContent and quizSession. No map tests. |
| react-frontend | `npm run lint` | Passed with no diagnostics. |
| react-frontend | `npm run build` | Vite 8.0.5 passed, 219 modules. HTML 0.46 kB, CSS 14.31 kB (3.55 gzip), JS 476.66 kB (146.40 gzip). Public assets excluded from those chunk sizes. One cold run warned about plugin time, subsequent build clean. |
| backend | `mvn test` | Passed 3 tests, none failed, errored or skipped. Context and quote service tests. Mockito warned about future JDK self-attachment. |

Local Vite production preview, headless Chrome, direct `/historical-map` load. Verified initial 754 BC artwork, slider, panel and desktop legend at 1440 × 1080. Confirmed stacked map and panel and partial scrollable milestone strip in a 390 × 1350 CSS-pixel frame. This was a layout smoke check. No real touch device, live API journey, interaction suite, deployed rewrite or V2 performance test was exercised.

## 2. Dataset investigation

Research as of 13 December 2026. Inspected publisher terms, inventories and selected files in memory. Sizes below describe source files before project filtering. Counts describe file contents, not verified historical events. No GIS files are included in this change.

### Natural Earth — choose for the physical base

[Physical downloads](https://www.naturalearthdata.com/downloads/50m-physical-vectors/) · [format and datum](https://www.naturalearthdata.com/features/) · [public domain terms](https://www.naturalearthdata.com/about/terms-of-use/)

Worldwide modern WGS84 shapefiles, no Roman dates or ownership. All Roman and neighboring regions share this frame. Start at 1:50m for a continental view. At 1:110m islands and bays risk disappearing. Compare 1:10m only if zoom needs more detail. Reuse and adaptation permitted, credit optional. Include “Made with Natural Earth” for traceability. Exclude modern administrative layers, artificial reservoirs and canals. Modern deltas, harbors, lakes and rivers can differ markedly from antiquity. Disclose this persistently.

| Archive | Embedded version | ZIP bytes | Global shapes / stored points |
| --- | --- | ---: | ---: |
| [Land](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_land.zip) | 4.1.0 | 457,183 | 1,420 polygons / 60,669 |
| [Coastline](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_coastline.zip) | 4.1.0 | 455,936 | 1,428 polylines / 60,416 |
| [Rivers and lake centerlines](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_rivers_lake_centerlines.zip) | 5.0.0 | 504,454 | 477 polylines / 25,751 plus null record 461 |
| [Lakes](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_lakes.zip) | 5.0.0 | 252,615 | 412 polygons / 19,778 |

Measured ZIP SHA-256 values follow. The catalog labels the first two layers 4.0.0. Prefer the actual archive metadata plus hash, and stop on unexpected drift. Counts come from shapefile record headers and point counts, excluding null shapes. Log the known null before filtering, preserve attribute alignment and reject unexpected invalid records.

```text
land       0b8e670cf80dce9cbebe2a193bc44ba5602758c22e1fa603980553646d7ff162
coastline  640f805509b822f57f4840a2e18d9ff2412cf1cf6976124701c2789436166fde
rivers     c607d9d7e7702827a7996fff6dc17b87a338c5ed3b52d12c402e0c9669cc7b56
lakes      f28d42c286d96b57a17aac2cbeb432f8c65532c20063495711fbc64e24666df3
```

### Seshat Cliopatria — best starting point for changing political geography

[Release v0.2.2](https://zenodo.org/records/24518977) · [data and schema](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2) · [data license](https://github.com/Seshat-Global-History-Databank/cliopatria/blob/v0.2.2/LICENSE.md) · [methods and limitations](https://pmc.ncbi.nlm.nih.gov/articles/PMC11822181/)

Global 3400 BC–2024 AD. The initial publication describes 508 irregularly dated source maps, generally favoring larger, longer-lived entities. Digitized atlas reconstructions have variable accuracy, especially for small states, overlapping power and fluid frontiers. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) allows adaptation with author and source credits, license link, preserved notices and disclosure of changes. Cite the release authors, DOI and methods paper.

The whole Zenodo release is 300 MB. The tag’s `cliopatria.geojson.zip` alone was 47,151,553 bytes, SHA-256 `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`. Its 177,317,136-byte EPSG:4326 GeoJSON contains 5,972 Polygon and 7,274 MultiPolygon features. Filter offline. Never ship this archive.

**Reproducible coverage check** — retain rows where `FromYear <= 476 && ToYear >= -754`, using the publisher’s inclusive endpoints. That yields 1,655 rows worldwide, including relations. Group by exact Name. The following five names account for 137 rows. A row can reflect a metadata change or span many years.

| Name | Rows | First through last source date within scope |
| --- | ---: | --- |
| Roman Kingdom | 2 | 750–501 BC |
| Roman Republic | 49 | 500–32 BC |
| Roman Empire | 55 | 31 BC–394 AD |
| Western Roman Empire | 18 | 395–475 AD |
| Eastern Roman Empire | 13 | 395–476 AD, final matching interval continues to 479 |

Carthage (28), Seleucid Empire (31), Ptolemaic Kingdom (29), Parthian Empire (28) and Sasanian Empire (21) are promising comparisons. Exclude RELATION rows from exclusive territory fills. The Republic starts later than the app’s 509 BC transition and the Empire earlier than 27 BC. Keep constitutional labels independent. The single 247–240 BC row crosses the Sicilian settlement, and 117–126 AD shares one row. Require independent checks for both. Five rows in the full file have a zero endpoint, including a Roman interval ending at zero. Preserve raw values in the audit log and quarantine ambiguous mappings until reviewed. Never expose zero or silently shift a whole era.

### Ancient World Mapping Center — Roman snapshots and comparison

[AWMC GIS](https://awmc.unc.edu/gis-data/) · [pinned repository and provenance](https://github.com/AWMC/geodata/tree/7ecf8bccea2efe1e1e9df2daf6001942de73fb87) · [political files](https://github.com/AWMC/geodata/tree/7ecf8bccea2efe1e1e9df2daf6001942de73fb87/Cultural-Data/political_shading)

Ancient Mediterranean and adjacent regions, drawing on the Barrington Atlas and modified OpenStreetMap data. Strong specialist reference, with period-specific interpretations and limited dates. CRS84 GeoJSON is straightforward to project. Inspected Roman files give the following actual geometries.

| Layer | Features | Bytes |
| --- | --- | ---: |
| 60 BC | 74 polygons | 203,892 |
| 117 AD extent | 112 polygons | 563,590 |
| 200 AD extent | 112 polygons | 566,644 |
| 200 AD provinces | 81 lines | 226,326 |
| Post-Diocletian provinces | 96 lines | 155,484 |
| Senatorial provinces | 8 multipolygons | 45,440 |

Linework can show divisions. It cannot alone identify named clickable provinces. Do not equate part counts or source ID fields with province IDs. Post-Diocletian and senatorial filenames do not establish exact years. Additional files cover Persia, Alexander, the Hasmoneans and Herod. Shoreline GeoJSON alone is 19,009,980 bytes. Avoid swapping coastlines with the year.

The repository specifies [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) for GeoJSON. For public use, retain notices, credit AWMC and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), link the license and address share-alike and machine-readable access to any derivative database or qualifying change set (§§4.2–4.6). Treat public rendered works and database redistribution separately. Use for independent checks initially. Before incorporating geometry, review the complete distribution design, including any combined database. File separation alone does not resolve obligations.

### Historical Basemaps — secondary comparison

[Inventory at 2bc211e](https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f/geojson) · [method notes](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/README.md) · [repository license](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/LICENSE)

Global continental-scale political and cultural regions. Counting world GeoJSON files gives **12** snapshots in scope, at 700, 500, 400, 323, 300, 200, 100 and 1 BC, then 100, 200, 300 and 400 AD. Files range from 881,812 to 1,185,421 bytes. The 100 AD file contains 440 MultiPolygons. Easy GeoJSON integration after filtering, useful for neighbors and broad overlap comparisons. The authors warn about disputed precision and overlapping civilizations. Do not use this as a province source or force continuous coverage. Repository GPL-3.0. Hold from distribution pending review of data rights, upstream provenance, license and modification notices, copyleft scope and corresponding source obligations.

### Project MERCURY and OxREP — discovery and urban research

[MERCURY directory](https://projectmercury.eu/datasets/) · [Hanson Cities Database v1.0](https://oxrep.web.ox.ac.uk/cities-database) · [Oxford archive](https://doi.org/10.5287/bodleian:eqapevAn8)

MERCURY indexes third-party resources. There is no single resolution, file size, year series, attribution or redistribution grant. Its older AWMC listing describes province boundaries around 60 BC and in 14, 69, circa 100, 117 and circa 200 AD, with extents for all but circa 100. Those links do not establish availability under the current GeoJSON terms. Some historical physical shapefiles are listed as CC BY-NC 3.0. Exclude these from unrestricted distribution.

A concrete MERCURY lead is J. W. Hanson’s Roman urban catalog, 100 BC–300 AD. The [main CSV](https://oxrep.classics.ox.ac.uk/oxrep/docs/Hanson2016/Hanson2016_Cities_OxREP.csv) measured 226,452 bytes. XLSX and linked tables describe locations, size, date ranges and civic status. Suitable for checking imperial city selections, weak outside the empire. Convert reviewed tabular places to points only. No political polygons or annual presence guarantee. Cite the database and 2016 monograph as requested. An explicit redistribution grant was not established, so keep as reference only.

### Pleiades — preferred place identifiers and settlement candidates

[Downloads and rights](https://pleiades.stoa.org/downloads) · [v4.1 release](https://github.com/isawnyu/pleiades.datasets/releases/tag/v4.1) · [GIS tables](https://github.com/isawnyu/pleiades.datasets/tree/v4.1/data/gis) · [precision notes](https://atlantides.org/downloads/pleiades/gis/) · [time vocabulary](https://pleiades.stoa.org/vocabularies/time-periods)

Ancient Mediterranean and wider ancient world. Version 4.1 (28 May 2025) documents 41,480 places. GIS CSV sizes are 16,048,687 bytes for places and 9,408,267 for location points. JSON, lines and polygons also exist. Use offline joins and stable URIs. Time attestations vary by feature, including 750–550 BC, 330–30 BC, 30 BC–300 AD and 300–640 AD. They are evidence within periods, without guaranteed continuous occupation. Inspect each name, location type, precision, accuracy radius and association certainty. Suppress misleading bounding-box centroids and associated modern locations. Valuable for Roman and neighboring settlements, unsuitable for inferring sovereignty. Under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) preserve supplied titles, creator/contributor credits, notices, source links and license, and describe adaptations.

## 3. Architecture decisions

| Option | Benefits | Cost and decision |
| --- | --- | --- |
| [D3 Geo](https://d3js.org/d3-geo) + React SVG | Fixed custom projection, straightforward path styling, SVG patterns and accessible DOM. React owns elements and selection. | Choose for bounded regional geometry. Dense paths, many labels and expensive filters can hurt mobile rendering. Import only needed modules on the V2 route. |
| [GeoJSON](https://www.rfc-editor.org/rfc/rfc7946) | Inspectable, directly compatible with GIS tooling, supports holes and islands. | Canonical exchange format. Repeated edges increase transfer and parsing. Keep geometry separate from dates. |
| [TopoJSON](https://github.com/topojson/topojson-client) | Shared arcs, boundary meshes, potential transfer savings. | Optional delivery format. Adds conversion, quantization risk and client decode. Compare gzip size, decode time and seams on the same features first. |
| [D3 Zoom](https://d3js.org/d3-zoom) | Wheel, touch, drag and programmatic transforms. | Considered with d3-selection. Phase 6 uses native pointer capture and a scoped wheel listener to avoid additional runtime dependencies. |
| [Leaflet](https://leafletjs.com/reference.html) | Mature mobile controls, GeoJSON, SVG/Canvas and plugin ecosystem. | Viable without tiles. Extra CSS, imperative map lifecycle and custom projection work complicate bespoke SVG typography and synchronized layers. Reconsider if standard map controls dominate. |
| [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) | GPU rendering, label placement, smooth large vector-tile views. | Highest expected runtime and deployment complexity here, with WebGL, workers, styles and possible sprite/font/tile hosting. Reconsider if bounded SVG fails measured targets. No hosted service required. |
| [Mapshaper CLI](https://github.com/mbloch/mapshaper/wiki/Command-Reference), [GDAL](https://gdal.org/en/stable/programs/ogr2ogr.html), QGIS | Offline topology-aware simplification, format conversion, CRS checks, clipping and visual QA. | Start with a pinned Mapshaper CLI outside the browser bundle. Use GDAL/GEOS for validity and difficult reprojections, QGIS for review. Record any manual changes as reproducible inputs. |

These are qualitative cost estimates. No V2 library was installed or benchmarked. Retain the current Vite static build, serving versioned local files from the same origin. Verify [Vercel SPA deep links](https://vercel.com/docs/frameworks/frontend/vite) on an authorized preview. Check existing hosting settings first. If necessary, scope a fallback to client routes so a missing GeoJSON file cannot return HTML as a successful response.

### Proposed files, added only as needed

```text
react-frontend/
  src/
    App.jsx                               lazy route and loading boundary
    pages/HistoricalMapV2Page.jsx         Layout, fallback link, selected state
    components/HistoricalMapV2/
      AtlasMap.jsx, layers/, AtlasLegend.jsx, AtlasPanel.jsx
      Timeline.jsx, MapControls.jsx, AtlasFullscreen.jsx, atlas.css
    hooks/useAtlasData.js, usePlayback.js, useMapZoom.js
    utils/atlas/
      years.js, intervals.js, resolveState.js, validate.js
      projection.js, paths.js, articleLinks.js, *.test.js
    data/atlas/
      milestones.js, sources.json, entities.json, regions.json
      control/, relationships/, provinces/, places/, events/
  scripts/atlas/                          pinned ingestion, validation and reports
  public/atlas/<release>/                 generated manifest, credits, base and overlays
  tests/atlas/                            React integration and browser scenarios
  package.json, package-lock.json         phase-specific scripts and dependencies
docs/HISTORICAL_MAP_V2_PLAN.md
```

Author in small reviewable files. Generate runtime data once per release, including a manifest linking each geometry ID to an asset. Do not eagerly import the authoring corpus, duplicate full GIS archives in Git or require a GIS install on Vercel. Keep unrestricted processed assets and notices reproducible in the build. Isolate styles under a V2 root.

## 4. Data contracts and chronology

Use stable opaque local IDs and explicit foreign keys. A place, region, government and shape have independent lifetimes. The following is a schema proposal, with no invented historical records.

| Collection | Required meaning and fields |
| --- | --- |
| Sources and evidence | `sourceId`, creator, title, version, URL/DOI, license and attribution, retrieval date, checksum where applicable. Evidence links carry source ID, exact page, feature or row locator, supported claim, reviewer and rationale. |
| Geometry | Immutable `geometryId`, type, CRS, source feature IDs, transformation history, source IDs, precision and asset key. Polygon/MultiPolygon for areas, lines for rivers or boundaries, points for located places. Never embed a permanent owner. |
| Entities and regions | `entityId`, kind (polity, kingdom, empire, administration, people, cultural group), dated names, optional parent, palette key. `regionId` identifies an area concept with dated geometry versions. Cultural labels alone imply no sovereign border. |
| Control | `id, regionId, geometryId, controllerId, validFrom, validUntil, controlType, sourceIds, confidence, historicalNotes`. Allow a null controller for unknown or disputed states, with explicit claimants where supported. New geometry version for a changed frontier. |
| Relationships | Dated subject, counterpart, optional region/geometry, kind (client, ally, influence, occupation, contested claim). Preserve local administration alongside Roman relationships. Separate governing authority from occupation and claims. |
| Provinces | `provinceId, administrationId, name, geometryId, validFrom, validUntil` with evidence. Version name and geometry independently of sovereignty. Distinguish border-only linework from selectable areas. Never project imperial divisions into earlier regimes. |
| Places and events | Place URI, dated names, location geometry, precision, attestation and certainty. Event ID, date or range, location/region/entity IDs, source IDs, optional verified article IDs. Leave text unlinked or markers absent when unresolved. |

Every historical assertion needs source locators, date precision (exact year, approximate, range, disputed), spatial and historical confidence, and a note explaining limitations. Keep original inclusive dates and time vocabulary alongside normalized records. Associate uncertain transitions with earliest/latest plausible dates and competing interpretations. Do not manufacture a midpoint.

### One shared time model

- Store signed civil years externally, BC negative and AD positive. Use sequential indices internally. For validated years, `index = year < 0 ? year + 754 : year + 753`. Invert with `year = index < 754 ? index - 754 : index - 753`. Indices 0, 753, 754 and 1229 give 754 BC, 1 BC, 1 AD and 476 AD. Step, compare and measure event distance using indices. Reject zero, fractions, out-of-range values and non-numbers. Reuse the V1 formatter only for validated values.
- **Year-end convention** — show the best-supported state at the close of the selected civil year. Record intra-year changes in the panel. A campaign maximum or source snapshot without a precise date may appear as a separately labelled reference, never silently as year-end control. Do not infer direct administration from military presence.
- Normalize to `startIndex <= i < endIndex`. Reserve 1230 as an exclusive bound only. Convert a publisher’s inclusive last year by adding one to its index after clipping to the atlas window. A single supported year occupies one slot. Require an explicit evidence horizon for continued control. Never use a missing end to mean forever.
- Validate one exclusive controlling record per region and time, plus spatial conflict checks across different IDs. Fail unexplained overlaps. Model documented disputes explicitly. Apply the same rules to versions of a province within its administrative level. Handle splits and unions through dated successor references. Legitimate overlaps across layers remain visible.
- Resolve active geometry, rule, relations, provinces, labels, places and events for one index. Sort current and nearby events by index distance, label nearby events with their real date and bound the search window. If only a change window is known, mark the interval uncertain. A coverage gap resolves to unknown. A failed asset load gets a retry state, distinct from missing evidence.
- Drive map, panel, accessible description and legend from the same resolved result. Clear stale selections when the ID disappears. Never use playback history to infer ownership. Seeking backwards and direct navigation must match a forward run.

### Trust and editorial coverage

Distinguish directly supported states, approximate reconstructions, contested control and unknown areas with text, patterns and a visible source drawer. Show reconstruction dates and limits. Neutral land means no supported territorial assignment. Publish counts of documented and approximate intervals, gaps and unresolved conflicts by region and period. Count selectable years separately. A gap must remain visible even between similar snapshots.

## 5. Geography, ingestion and presentation

1. **Register inputs.** Pin the exact archive/tag, hash, feature keys, terms and credit for every layer. Keep a human-readable source manifest with the release. Reject missing rights, source links or incompatible combinations. Record tool versions, command arguments, field mapping, exclusions, corrections, before/after feature and vertex counts, output hashes and reviewer. Keep raw inputs outside the public directory.
2. **Normalize offline.** Check declared CRS and axis order. Convert once to WGS84 longitude then latitude in decimal degrees. Fail non-finite/out-of-range coordinates, empty geometries, degenerate lines, unclosed rings, self-intersections, misplaced holes, unexpected geometry types and duplicate IDs. Use a GIS validity check plus project-specific checks. Review repairs visually. Do not silently drop troublesome islands or fill holes.
3. **Choose the view once.** Prototype [geoConicEqualArea](https://d3js.org/d3-geo/conic) for a broad east–west mid-latitude region. Compare against a simple equirectangular view for edge distortion. Establish a padded envelope using measured physical features and verified geographic reference points. Cover Ireland and Britannia, Hispania, Gaul, Germania, central and eastern Europe, Italy, Balkans, Greece, Anatolia, Black Sea, Caucasus, North Africa, Egypt, Levant, Mesopotamia and Persia. Verify extremities before freezing numeric parameters and regression fixtures. Never fit to selected political features.
4. **Clip and simplify.** Retain a margin beyond the viewport. Simplify shared borders together, preserve islands and holes, compare areas and coast alignment against the source. Derive coastline strokes from land where possible, avoiding artificial clip edges. Use the same physical frame for all dates. Flag mismatches such as port locations inland. Never move a settlement, force a historical frontier onto a modern one or silently erase disputed coastal geometry.
5. **Prepare paths.** Store RFC 7946 winding. For the regional polygons here, adapt to [D3 spherical winding](https://d3js.org/d3-geo) on a copy before projection, with clockwise exteriors and counterclockwise holes. Test against the complementary-world-fill failure. Fit the static envelope once in a fixed SVG viewBox. Preserve aspect ratio when resizing. Use one transform for aligned layers, including pointer inversion and label anchors.
6. **Publish locally.** Generate small versioned assets and attribution metadata. Validate response status, type and manifest version. Cache immutable geometry by release and ID, projected paths by projection version and geometry. Abort or ignore stale loads. Keep controls and a V1 link available on error. Never fetch per year.

**Layer order** — sea and parchment, land and coastline, hydrography, optional relief, political areas, province divisions, settlements, political and geographic labels, optional event markers. Keep inland water legible through fills or a shared mask. Use `#9d3f2f`, `#c79a4d` and `#5b7f95` as starting Roman, allied and contested colors. Add a distinct eastern plum, consistent neighboring palettes, serif labels, stronger sovereign borders and lighter internal rules. Differentiate client status, influence and uncertainty with patterns and text. Keep controls readable without texture. Provide a keyboard-accessible text equivalent to all selectable areas, including those too small to click.

**Responsiveness** — separate memoized static layers from dated layers. Index changes by boundary year, cache resolved intervals and render only active features. Keep the range value responsive and coalesce expensive work at animation frames. Commit matching map and panel state together. No hidden map per year. Use release-specific chunks only when size warrants them. Profile production mode on desktop and a mid-range mobile target, recording browser, device, timing method, cold/warm runs, route and asset bytes (raw/gzip), parse and projection costs, SVG node count, p95 input-to-paint, dropped frames and memory after repeated playback. Compare with V1 and ensure no atlas fetch on unrelated routes. Set measured budgets after Phase 2. Try simplification, label culling and shared arcs before workers, Canvas or WebGL.

## 6. Verification and historical checks

Run `npm test && npm run lint && npm run build` from react-frontend each phase. Keep existing scripts in the test chain. Run `mvn test` from backend for the baseline, integration changes and final regression. Start pure utilities with Node strict assertions. For React effects, mocked fetch, router navigation, user actions and fake clocks, add compatible development-only Vitest, jsdom and React Testing Library when components arrive. Use real browser checks for layout, SVG hit testing, pinch and focus. Consider Playwright if repeatable browser coverage warrants the dependency.

- **Pure and data tests** — enumerate all 1,230 round trips, unique labels, edge stepping, comparison, BC/AD crossing, rejected input, exclusive ends, uncertain windows and event distances. Test ownership and province version changes, inactive entities, duplicate IDs, missing geometry/source/article references, legal and illegal overlaps, unknown control, data gaps, stale loads and deterministic seeks. Validate polygons, holes, MultiPolygons, tiny islands, CRS, projected bounds, simplification and shared seams.
- **Integration** — simulate pending, failed, malformed and successful data. Verify slider, year entry, keyboard, year/milestone buttons, URL refresh/back/forward, state-dependent paths, stable physical layers and synchronized panel. Exercise playback speed, pause, restart, end, unmount and StrictMode cleanup. Test selection, keyboard/touch alternatives to hover, toggles, fullscreen, focus return and reset. Verify no per-tick network traffic.
- **Regression** — home offers one atlas link, old map bookmarks retain the selected year, and the atlas error screen offers reload and Home. Exercise periods, global and local search, filters and highlights, period/event/figure details, sibling navigation, Markdown, existing/internal/external links and article lightboxes. Include API errors. Smoke-test direct loads, small screens and reduced motion. Do not assume the two existing scripts cover these flows.

### Historical reference checks

The table lists the original acceptance criteria. Phase 7 records the results and limits of each comparison. The references support historical context. Every spatial assertion still requires licensed geometry and a source locator. Track unmet checks as coverage gaps, never as passing tests based on absence alone.

| Reference year(s) | Expected check and starting evidence |
| --- | --- |
| 754 and 753 BC | Small settlement context only, distinguish tradition and uncertainty. No large Roman polygon. [The Met, The Year One](https://resources.metmuseum.org/resources/metpublications/pdf/The_Year_One_Art_of_the_Ancient_World_East_and_West.pdf#page=40) |
| 264 BC | Roman predominance across most of peninsular Italy. Check reviewed regions and distinguish allies from direct rule. [The Met, Italian chronology](https://www.metmuseum.org/toah/ht/04/eust) |
| 242 → 241 BC | Test documented western Sicilian holdings after the settlement, without assigning the whole island or imposing later province lines. [First Punic War](https://www.worldhistory.org/First_Punic_War/) |
| 31 → 30 BC | Egypt transitions from outside direct Roman administration to annexation. [The Met, Roman Egypt](https://www.metmuseum.org/essays/roman-egypt) |
| 105, 106, 117 and 275 AD | Check Dacia Traiana before and after conquest, established control and later abandonment. Flag the withdrawal around 271 as approximate. [Dacia](https://www.worldhistory.org/dacia/) |
| 117 and 118 AD | Record Trajan’s maximum around 117, compare AWMC’s snapshot separately, and check subsequent eastern withdrawals. Avoid a maximum-area assertion on the year-end series. [Trajan](https://www.worldhistory.org/trajan/) and [Hadrian’s travels](https://www.worldhistory.org/article/1892/hadrians-travels/) |
| 395 AD | Distinguish the two courts after Theodosius. A division of administration need not imply two unrelated civilizations. [University of Chicago](https://penelope.uchicago.edu/encyclopaedia_romana/romanforum/aemiliacoin.html) |
| 438 → 439 AD | Vandal capture of Carthage. Check the city separately from the entire African region. [The Met, Western North Africa](https://www.metmuseum.org/toah/ht/05/afw) |
| 475 → 476 AD | Western imperial rule in Italy ends by the project convention. The East continues. Explain competing claims and the conventional endpoint. [Western Roman Empire](https://www.worldhistory.org/Western_Roman_Empire/) and [Eastern continuity](https://www.worldhistory.org/Byzantine_Empire/) |

## 7. Implementation roadmap

Each phase inherits the verification commands above. Keep code, data releases and rollout changes independently reversible in small commits. No push, merge, production deployment or V1 retirement is implied.

### Phase 1 — investigation and planning · complete

- **Objective and work** — establish baseline, inspect UI and assets, measure source availability, choose architecture and record risks in `docs/HISTORICAL_MAP_V2_PLAN.md`. Existing dependencies only.
- **Checks and acceptance** — record actual test, lint, build and browser results, traceable dataset comparisons and a scoped next step. Confirm the diff contains only the plan.
- **Limits and rollback** — no validated historical corpus or V2 performance results. Revert the documentation commit alone.

### Phase 2 — fixed physical map · complete

- **Files and dependencies** — `App.jsx`, `pages/HistoricalMapV2Page.jsx`, `components/HistoricalMapV2/{AtlasMap.jsx,layers/,atlas.css}`, data loader, projection/path helpers, ingestion scripts, versioned base assets, tests and package files. Use d3-geo, pinned offline tooling and the component test dependencies described above.
- **Work** — add only a lazy experimental route, Layout, credits and V1 link. Process the four Natural Earth candidates, dropping redundant coastline data if land strokes suffice. Build the sea, land, river and lake layers, known-null handling, loading/error/retry and fixed view. No politics, annual controls or home link changes.
- **Checks and acceptance** — automate geometry, winding, projection, asset integrity, error recovery and V1 navigation tests. Visually review desktop and mobile, extent edges, island groups, water, Nile delta and Black Sea. Verify a stable path under parent rerenders, reproducible hashes, no modern borders, no V2 assets on home and recorded bundle/timing measurements.
- **Limits and rollback** — modern generalized geography, no historical accuracy claim. Revert route and isolated additions together, including dependency changes.

#### Phase 2 results

Run `npm run dev` in `react-frontend` and open `/historical-map-v2`. The route is intentionally absent from the home page. V1 remains at `/historical-map`. The new page uses the shared Layout, a lazy module, one local GeoJSON request, an immutable projected result per loaded release and a retryable failure state. Narrow screens open a horizontally scrollable sheet centered on the Mediterranean with an option to fit the full map. The original styles and artwork remain available on V1.

- **Data** — [rebuild instructions](../react-frontend/scripts/atlas/README.md) and [release manifest](../react-frontend/public/atlas/physical-v1/manifest.json). Six public-domain Natural Earth archives produce 214 land, 171 river and lake-centerline, 97 lake and six marine label features. These include the Tiber from the more detailed 1:10m archive. The separate coastline validates land edges. Pinned PyShp and Shapely were used instead of Mapshaper to check original record numbers, nulls and GEOS validity in one offline script. Two independent builds produced identical SHA-256 values.
- **Projection** — [fixed Albers equal-area](../react-frontend/src/utils/atlas/projection.js), central meridian 22° E, reference latitude 41° N, standard parallels 30° and 55° N. Scale 940, translation (600, 350), 1200 × 680 viewBox. A finite-difference comparison of east–west and north–south scales at the Great Britain polygon vertices gave ratios of 0.97–1.05 for Albers and 1.56–1.92 for unadjusted equirectangular. The tests sample all viewport edges within the padded crop and check islands, inland seas and rivers. Modern physical features remain approximations.
- **Build** — Vite 8.0.5. V2 JS 30.68 kB (11.76 gzip), CSS 5.42 kB (1.71 gzip). Main JS 477.15 kB (146.61 gzip), compared with 476.66 kB (146.40 gzip) before V2. GeoJSON 494,387 bytes, 177,532 with local gzip. The Vite preview served it uncompressed. The V2 route skips the global 2.7 MB background. Home loaded no atlas chunks or data.
- **Local timings** — headless Chrome 158, unthrottled Vite production preview on localhost. A fresh browser context followed by reload for each viewport. Approximate time from navigation to the second animation frame after SVG insertion, 517/408 ms at 1440 × 1000 and 479/403 ms at emulated 390 × 844. First-load response body read and parse took 13/9 ms respectively. Validation, projection and React mount after parsing took 67/55 ms. There were 68 SVG descendants. These single-run observations are a baseline, not device or network guarantees.
- **Checks** — existing Node scripts, seven new [Vitest tests](../react-frontend/tests/atlas/), ESLint, production build and three Maven tests passed. Chrome checked the physical map at both widths, mobile fit and detail modes, HTTP 503 recovery, V1 navigation, all ten V1 stages, lightbox and Escape, and the original home and V1 backgrounds. No real mobile hardware, live deployment, historical accuracy validation or full article regression suite was exercised.
- **Review thresholds** — remeasure before accepting changes that increase the physical asset beyond 200 kB gzip, the initial V2 JS chunk beyond 16 kB gzip, or typical parse-to-mount time above 100 ms under the same local setup. Investigate any atlas request on unrelated routes. Set separate interaction budgets when dated overlays exist.

### Phase 3 — political resolver and first evidence · complete

- **Files and dependencies** — `utils/atlas/{years,intervals,resolveState,validate}.js`, sources, entities, regions, control and relationships, political layer, legend, panel, ingestion and tests. Depends on Phase 2 and approved rights for each input.
- **Work** — pilot a small cited change such as 31/30 BC Egypt using reviewed Cliopatria geometries and independent evidence. If the geometry cannot support the claim, publish its uncertainty and select another verified change for the renderer test. Include a second polity and an explicit gap. Use test-selected years before adding public timeline controls.
- **Checks and acceptance** — verify source IDs, split or reused shapes, version lookup, gaps, conflict rejection, determinism and exact transition tests. Review overlays against physical geography and supporting sources. Require one defensible change with inspectable provenance, no fabricated fills and unchanged base paths.
- **Limits and rollback** — sparse pilot only. Revert overlay and manifest to the Phase 2 base.

#### Phase 3 results

Phase 3 opened at **year-end 30 BC** and accepted a test-selected signed year. The public timeline replaced that test prop in Phase 4. See the [source review and rebuild procedure](../react-frontend/scripts/atlas/README.md#political-pilot) and [dated evidence](../react-frontend/src/data/atlas/political.json).

| Region | 31 BC | 30–28 BC | Limits |
| --- | --- | --- | --- |
| Egypt | Ptolemaic rule | Direct Roman rule | Stable approximate core. Independently dated annexation overrides the source label. |
| Wider Roman territory | Partial western frame | Larger Roman frame | The civil war grouping changes. Newly colored land cannot be equated with conquests. |
| Judea | Herod, client of Rome | Same relationship | A long-range reconstruction cannot show individual grants. |
| Nabataea | Nabataean Kingdom | Same polity | Approximate margins. |

Each row covers four selected years out of 1,230. The previous and following years (32 and 27 BC) are explicit regression checks for gaps. There are five geometry versions, six control records, one client relationship and two dated events. Only the two Roman geometries have a positive-area overlap, and their validity intervals are disjoint. No unreviewed dates are filled. All non-pilot lands stay neutral. This is an editorial reconstruction without independent specialist certification.

[Year conversion and resolution](../react-frontend/src/utils/atlas/) use adjacent indices for 1 BC and 1 AD and validate half-open intervals. Each lookup drives the SVG, accessible legend, event and evidence panel. Loaders cache projected paths and retry failed layers separately. [Tests](../react-frontend/tests/atlas/) verify all year round trips, exact transitions, disputed and unknown fixtures, citations and reference integrity, spatial and temporal conflict rejection, independent control and client ties, deterministic seeking, unchanged SVG land and V1 regression.

Two political builds produced identical SHA-256 values. Vite produced 46.11 kB of lazy V2 JavaScript (17.26 gzip), 7.46 kB of V2 CSS (2.25 gzip) and a 42,937-byte political asset (10,693 bytes with local gzip). The V2 JS chunk exceeded the 16 kB review threshold by 1.26 kB with the resolver, evidence catalog and panel. Main JS stayed at 146.61 kB gzip. No additional dependency. Before broadening coverage, measure moving the larger catalog out of the route chunk.

Chrome 158 against the local production preview reached the second animation frame after the Egypt path appeared in approximately 565 ms at 1440 × 1000 and 497 ms at emulated 390 × 844. These are single samples. The test-selected 31 BC view and the default 30 BC view had identical base land and Egypt path strings and different wider Roman outlines. Checked evidence disclosure, mobile fit/detail, political HTTP 503 recovery with the physical layer still visible, all V1 stages, lightbox dismissal and no atlas requests on home. Existing Node scripts, 26 Vitest tests, ESLint, production build and three Maven tests passed. No device lab, deployed host or exhaustive historical review.

### Phase 4 — annual navigation and playback · complete

- **Files and dependencies** — V2 page, Timeline, AtlasPanel, usePlayback, year and query helpers, milestones and tests. Reuse Router, React and the Phase 3 resolver.
- **Work** — single index for range, BC/AD entry, year steps, Home/End and arrows, previous/next milestone, play/pause, speed and restart. Mark 754, 509, 264, 146, 44 and 27 BC and 117, 284, 395 and 476 AD proportionally. Use a separate accessible list for crowded labels. Validate a single signed integer `?year=-44` or `?year=117`, fallback to 754 BC on invalid input. Replace history during scrubbing/playback, commit explicit navigation and handle popstate. Stop on pause, unmount and final year. Start paused.
- **Checks and acceptance** — exhaustive index and fake-clock tests plus real browser rapid scrubbing, deep links, keyboard, playback speed changes and mobile entry. Every year selects deterministically without zero, stale text, timer leaks, coastline changes or year-by-year requests.
- **Limits and rollback** — many adjacent years share the same reconstruction. Revert timeline and URL integration, keeping the reviewed pilot.

#### Phase 4 results

- The [timeline](../react-frontend/src/components/HistoricalMapV2/Timeline.jsx) opens paused at **30 BC**. The range uses one-year steps, arrow keys and Home/End. Enter a positive number with BC or AD and press Enter or Go. Step through years or jump among the [ten V1 milestones](../react-frontend/src/data/atlas/milestones.js). The proportional marks have a separate select menu containing every label, including those omitted for space. The 754 BC bookmark identifies the foundation era.
- [Playback](../react-frontend/src/hooks/usePlayback.js) advances one index per tick at 1, 2, 5 or 10 years per second. It crosses directly from 1 BC to 1 AD. Restart plays from 754 BC at the selected speed. Playback stops at 476 AD. Play at the endpoint starts over. Manual seeking and browser history navigation pause playback. The clock stops on unmount.
- [Shareable URLs](../react-frontend/src/utils/atlas/yearQuery.js) use one canonical signed civil year. Try `?year=-31` or `?year=117`. Invalid or repeated values resolve to 754 BC and are replaced in place. Explicit year and milestone jumps create history entries. Scrubbing and playback replace the current entry. Continuous writes are limited to one per 400 ms, so the address bar can briefly trail the display. Pause or release the slider for the final shareable URL.
- The SVG, accessible date, panel and citations use the same year-end result. The physical layers are memoized independently. Outside **31–28 BC** the political paths and pilot citations disappear. The panel offers shortcuts back to the four reviewed years. A milestone name provides navigation context only. No political data or V1 behavior changed.

**Verification** — both existing Node scripts, 34 atlas tests, lint, production build and three Maven tests passed. [Tests](../react-frontend/tests/atlas/) cover all 1,230 year links, BC/AD, invalid dates, strict milestone neighbors, browser history, speed changes, pause, restart, the final year, cleanup in StrictMode and the 31/30 BC change during playback.

Headless Chrome 158 against the local production preview passed keyboard, rapid drag, refresh, Back/Forward, mobile entry, evidence, layer retry, V1 and home checks. At eight viewport widths from 320 to 1440 CSS pixels the timeline fit without overlapping labels. Desktop and mobile emulation used the same computer. No physical touch device, other browser engine or deployed host was tested.

On a 1440 × 1000 viewport, 80 synthetic range inputs cycling through 32–26 BC took 33.3 ms median and 34.4 ms p95 from dispatch to the second animation frame. A separate drag retained the same land path and browser history length. Only the two initial GeoJSON requests occurred. These local samples are a responsiveness check. The lazy V2 chunk measured 52.09 kB JS (19.38 kB gzip) and 11.81 kB CSS (3.38 kB gzip). JS increased 2.12 kB gzip from Phase 3 and remains above the original 16 kB review threshold. Main JS measured 146.67 kB gzip. No dependency was added.

**Rollback** — revert `a7969f3` then `5f5ea38` to restore the fixed 30 BC page and retain the Phase 3 data and resolver.

### Phase 5 — historical coverage, provinces, neighbors and cities · complete

- **Files and dependencies** — dated data collections, place and article adapters, province, city, event and label layers, evidence reports and fixtures. Use reviewed political releases, Pleiades subsets and separately cleared province data. No required backend change.
- **Work** — review in successive regional batches. Start with Latium, Veii, Latin and Samnite wars and Italy. Continue through the Punic Wars, Hispania, Africa, Macedonia, Greece, Anatolia, Syria, Gaul, Egypt, Augustan expansion, Britannia, Dacia and Trajan/Hadrian. Follow with third-century fragmentation, Gallic and Palmyrene states, Aurelian, Dacian withdrawal, Tetrarchy, imperial courts and migrations through 476.
- **Neighbors** — prioritize Etruscan, Italic, Greek, Celtic and Germanic communities without hard cultural borders. Review Carthage, Macedon, Achaemenids, Alexander, Seleucids, Ptolemies, Numidia, Pontus, Parthians, Sasanians and Dacians. Cover Goths, Huns, Vandals, Visigoths, Franks and Burgundians where evidence permits.
- **Checks and acceptance** — validate each batch, dated name and shape versions, coordinates, link targets, spatial conflicts, source rights and applicable reference checks. Manually compare representative years before and after each change. Require a reviewed coverage and omissions report per era. No placeholder records or clickable provinces inferred from lines alone.
- **Limits and rollback** — specialist review and licensing constrain scope. Roll back a batch and its manifest, retaining older validated releases.

#### Phase 5 results

The [expanded atlas](../react-frontend/public/atlas/political-v2/manifest.json) replaces the four-year pilot in V2. It opens at 30 BC and keeps all annual controls. **Jump to an event** selects one of 50 dated entries. Sixteen entries link to 13 distinct existing articles. Rings identify related sites, including places connected with an event away from the battlefield. The settlement index lists every active place with a gazetteer link, position, display window and contributor credit. Gold diamonds mark selected reference sites for provinces. A dashed outline in 117 AD illustrates campaign reach.

The release contains 373 geometries, 383 dated territorial assignments, 26 political entities, 33 settlement or site records from 32 Pleiades records, 13 province versions, three independent city-control records and one client relationship. The [build procedure](../react-frontend/scripts/atlas/README.md#expanded-release-phase-5) explains attribution, adaptation and validation. Each region and period needs its own review. The [coverage counts](../react-frontend/public/atlas/political-v2/coverage.json) measure the presence of at least one active record anywhere in the atlas. **No year has been certified as geographically complete.** Repeated source frames do not establish annual change.

| Period | Years with at least one outline | Years with named provinces | Event years | Evidence and omissions |
| --- | ---: | ---: | ---: | --- |
| 754–510 BC | 245 | 0 | 2 | Rome is a settlement. Early Cliopatria polygons miss the city and contain Veii. Use selected near-eastern kingdoms, Carthage and sites for regional context. No Etruscan national border. |
| 509–28 BC | 482 | 184 | 21 | Veii, Latin and Samnite conflicts, the Punic settlements, Hispania, Africa, Macedonia, Anatolia, Syria, Gaul and Egypt. The first Roman sphere appears in 338 BC. Campaigns, allies and direct government often share an outline. No unified Greek, Italic or Celtic frontier. |
| 27 BC–234 AD | 261 | 261 | 9 | Augustan changes, Britain, Dacia, Arabia, the eastern campaigns and selected administrations. The post-invasion British frame overstates first-year control. AD 200 is the only dated boundary-line snapshot. |
| 235–283 AD | 49 | 49 | 6 | Separate Gallic and Palmyrene governments, approximate Dacian withdrawal, reconquests. The Gallic frame omits changing claims in Hispania. |
| 284–394 AD | 111 | 1 | 4 | Diocletian, the Tetrarchy, Constantinople and Adrianople. The Tetrarchy shares one territorial sphere. No reconstruction of the changing dioceses or Gothic cultural boundaries. |
| 395–476 AD | 82 | 0 | 8 | Two imperial courts, Visigoths, Vandals, Burgundians and Franks. Raids and foederati make political edges uncertain. The Huns appear through events. Italy after the deposition and the extent of Nepos’s claims remain unassigned. |

**Review decisions**

- [Cliopatria](https://doi.org/10.5281/zenodo.24518977) provides approximate outlines under CC BY 4.0. [Source rules](../react-frontend/scripts/atlas/polities.json) and [review exceptions](../react-frontend/scripts/atlas/expand.py) preserve the distinction between an original shape and the year assigned to it. Two source endpoints at zero are retained in provenance and clipped to 1 BC for display. Other source gaps stay open. Article prose is original. See the [chronology and sources](../react-frontend/scripts/atlas/history.json).
- Apply the next source frames at the Latin settlement, the 241 BC peace in Sicily and the 146 BC African settlement. Sample the western Sicilian change at 12.55° E, 37.83° N while checking Syracuse separately. Preserve the Egyptian review above. Geography is too coarse to infer control of coastal city points.
- Compare [AWMC’s 117 AD extent](https://github.com/AWMC/geodata/tree/7ecf8bccea2efe1e1e9df2daf6001942de73fb87/Cultural-Data/political_shading/roman_empire_ce_117_extent) separately. Of 112 parts one was invalid in GEOS. The comparison and Cliopatria’s campaign outline both include the Dacian sample at 22.8° E, 45.52° N and differ near Ctesiphon at 44.58° E, 33.09° N. Only the Cliopatria reference includes that point. Pair the reduced 127 AD Roman and Parthian frames for 117–126 as a low-confidence proxy following [Hadrian’s withdrawal](https://resources.metmuseum.org/resources/metpublications/pdf/The_World_between_Empires_Art_and_Identity_in_the_Ancient_Middle_East.pdf#page=19). The solid layer cannot date each withdrawal. Use a similar reduced pair for 166–183 after the sack of Ctesiphon.
- In the third century combine the central and eastern command outlines before Zenobia’s expansion. Use the earlier eastern outline as a proxy for 270–271. From 271 omit northern Dacia, subtract the eastern frame and exclude rounding slivers along the Sasanian frontier. Restore eastern lands in 272 and join the Gallic frame to the center in 274. These are editorial combinations with explicit limits.
- Record Carthage’s capture at the city level in 439. Exclude the central Italian raid polygon from the Vandal frame for 455–457. The Burgundian 443–450 source lies inside the western frame, so the separate fill starts in 451. The appearance of a separate fill is not a founding date. The last year keeps the eastern administration.
- [Pleiades](https://github.com/isawnyu/pleiades.datasets/releases/tag/v4.1) supplies credited positions under CC BY 3.0. Historical names and dates are editorial display windows. [AWMC’s unchanged AD 200 linework](../react-frontend/public/atlas/awmc-200/README.md) is available separately under ODbL 1.0, with its original license and source credit. The renderer omits one empty feature. No automatic polygonization, projection-based assignment of city ownership, or extrapolation to neighboring years. Review data rights and historical choices with specialists before public rollout.

**Verification and measurements**

Two builds produced SHA-256 `c1e59034d3f0f2b126d97b2a71faa01753412c4813319e8ebf14ccb77cb0267e`. GEOS checked 983 pairs of concurrent outlines. The [tests](../react-frontend/tests/atlas/coverage.test.js) check dates, geometry, reference points, control, name changes, campaign separation, article validation and malformed data. Both Node scripts, 47 atlas tests, lint, production build and three Maven tests passed. No backend code, V1 route, home link or dependency changed.

Local headless Chrome 158 at 1440 × 1000 and emulated 390 × 844 checked event selection, province timing, city credits, playback, stable geography and retry of both historical layers. All linked articles returned titles and Markdown from the local Spring Boot service. Checked article navigation and Back, all ten V1 stages, lightbox dismissal and no atlas requests on home. No physical phone, deployment or cross-browser testing.

The new political file is 3,824,267 bytes (269,117 gzip). Independent linework is 226,326 bytes (61,516 gzip). The V2 route is 20.26 kB JS and 3.71 kB CSS gzip. Main JS is 146.68 kB gzip. The three GeoJSON files load once per release on V2. Political paths are projected and cached on first use. Against the uncompressed local preview, the second frame after settlement insertion in 200 AD took 723 ms desktop and 652 ms mobile. For 80 repeated seeks across AD 187–216, p95 to the second animation frame was 34.5 and 34.3 ms respectively. These are local observations. Revisit the original 16 kB JS review threshold and measure actual network compression during Phase 6.

**Rollback** — revert `024f375` to restore the annual timeline with the Phase 3 pilot. Revert `da62be5` afterwards to remove the expanded release and its processing inputs. Retain the physical and pilot assets.

### Phase 6 — styling, interaction and performance

- **Files and dependencies** — V2 layers, scoped CSS, AtlasFullscreen, MapControls, useMapZoom, accessibility and performance tests. Use Pointer Events for the bounded camera. Keep the existing D3 Geo projection. Consider topojson-client only after a measured comparison.
- **Work** — implement bounded drag, wheel/pinch, reset and buttons, tooltips, region/province selection, related events and separate political, province, city, label and event toggles. Expand the same live map container with its timeline and panel. Keep year, view and selection, handle Escape, focus containment/return and body scroll cleanup. Apply original antique styling and reduced motion.
- **Checks and acceptance** — automate interactions and listener cleanup. Test real touch, keyboard, color-independent status, high zoom, resizing, fullscreen exit and long playback. Meet Phase 2-derived performance budgets on the agreed devices. No jumping coastlines or loss of state.
- **Limits and rollback** — dense labels and low-powered devices may require reduced detail. Revert interaction/style commits independently or restore the simpler assets.

#### Phase 6 results

**Exploring the map**

- Open `/historical-map-v2?year=-31`, hover or select Egypt and advance to 30 BC. The selection follows the region across the transfer of control. Jump to 27 BC to see it clear when that particular record disappears. The opening date remains 30 BC without a query.
- Drag, pinch or scroll over the map. The buttons and the focused map's +, −, arrows and Home keys provide zoom, pan and reset. The range is 1×–8×. Narrow screens open at 2.6× with a taller window. Fit map reveals the whole sheet. Use Fullscreen to expand the same map, timeline and evidence in a browser-window dialog. Escape closes an open layer menu first, then exits the dialog.
- Toggle political territories, province divisions, cities, geographical labels and historical events independently. The event picker and source evidence remain available. Click a region or use its political legend button. Select a settlement by name, or use the settlement picker when labels are suppressed. Event rings identify related sites, which may differ from the event's actual location.
- At `?year=200`, select the diamond at Alexandria or choose Aegyptus in the province list. Gold diamonds use independently dated reference sites. The AD 200 AWMC lines lack a verified mapping to named areas. They are visual context only. A province with no active reference site is still selectable in the list. This release adds no inferred polygons, new boundaries or historical coverage.
- Selection pauses playback. The panel includes the date range, notes, documented ownership where available, and up to three nearby dates tied to the same site or explicitly linked region. Event stories link to existing articles and selected biographies from the shared registry. Turning a layer off clears selections on that layer. Camera, layer and selection choices last for the mounted page. The year remains shareable via the URL.

**Implementation**

`HistoricalMapV2Page.jsx` shares one dated snapshot and layer state between the map and panel. `inspection.js` resolves stable keys against the current year. `MapViewport`, `MapControls`, `LayerControls` and `AtlasFullscreen` live alongside the SVG layers and scoped styles in `src/components/HistoricalMapV2/`. The crimson controls, hand-drawn SVG laurels, serif labels, parchment, gold markers and dashed emphasis preserve the existing palette. Fill transitions respect reduced motion. The legend and panel provide text and keyboard alternatives to pointer targets.

`useMapZoom.js` uses native pointer capture for one- and two-pointer gestures and removes the non-passive wheel listener on teardown. `camera.js` clamps the projected window, keeping a single transform for every layer. The browser composites the SVG during motion. After 130 ms of inactivity the map adjusts lettering and line weights and releases the temporary compositor hint. A direct viewBox rewrite in the first prototype was slower. No new runtime packages or data requests were needed.

`createResolver` in `resolveState.js` indexes each start, exclusive end and both sides of single-year events. Years with identical evidence reuse layer arrays, including in reverse. The date still changes each year. Add any future temporal data source to this index and the all-years comparison in `tests/atlas/coverage.test.js`. Geography and dated layers are memoized independently. The closed settlement index defers its detailed markup.

**Verification on 13 December 2026**

- `npm test` passed the two Node checks and 54 Vitest tests across nine files. New camera, interaction and coverage tests check pinch anchors and bounds, all 1,230 indexed years against direct resolution, ownership transitions, layer independence, keyboard navigation, focus, scroll restoration and listener cleanup. `npm run lint`, `npm run build` and all three backend tests via `mvn test` passed.
- Headless Chrome 158, unthrottled Vite production preview on loopback. Checked desktop mouse and keyboard and Chrome-emulated touch including two-pointer pinch and drag. Inspected 320, 390, 1100 and 1440 px layouts. Tested 8× zoom, resizing, reduced motion, tooltip and marker selection, all five switches, Tab wrapping, Escape and focus return. A 180-step run at 10 years/s through 476 AD kept the same SVG and land node with three initial GeoJSON requests and no more.
- Checked the V1 slider at all ten stages and V1 lightbox, home isolation, political data retry after a simulated 503, periods list, Caesar search, event Markdown and internal links, article image expansion, and navigation to the Cleopatra biography. The five linked figure endpoints returned articles from the local backend.

| Local production preview | 1440 × 1000 | 390 × 844 emulated |
|---|---:|---:|
| Navigation to second frame after settlement insertion in 200 AD | 625 ms | 674 ms |
| Annual seeks, median / p95 | 33.3 / 34.3 ms | 33.4 / 34.4 ms |
| Wheel zoom before compositing, median / p95 | 60.4 / 84.6 ms | 59.6 / 83.6 ms |
| Wheel zoom after compositing, median / p95 | 33.3 / 34.4 ms | 32.9 / 36.9 ms |

Repeat with a fresh context and the 200 AD URL. Time from each input dispatch through two requestAnimationFrame callbacks. Use 80 range inputs cycling through 187–216 AD, followed by 60 centered wheel inputs alternating ten −80 and ten +80 pixel steps. These timings include frame scheduling and exclude final idle refinements. They are local samples, not device guarantees.

**Remaining limits** — V2 JS is 69.54 kB (25.01 gzip), up from 20.26 kB gzip in Phase 5 and above the 16 kB review threshold. Scoped CSS is 20.81 kB (5.09 gzip). Main JS stays at 146.68 kB gzip. Encoded and decoded GeoJSON body sizes matched on the preview, totaling 4,544,980 bytes uncompressed. Check HTTP compression and caching on an authorized hosting preview before release. Validate actual phone hardware and low-powered devices separately. At high zoom, differences between the historical outlines and the modern coastline become more visible.

**Rollback** — revert the Phase 6 documentation update, then `10ae155`, `3a37ceb` and `08cdbcb` in reverse implementation order to return to the Phase 5 preview at `ec56f7e`. No package, backend, source data or V1 changes to undo.

### Phase 7 — validation and controlled integration

- **Files and dependencies** — historical fixtures, browser/regression tests, rollout and attribution notes. Consider `HomePage.jsx`, route or hosting configuration only with approval. Depends on reviewed coverage, rights and performance reports.
- **Work** — reconcile historical exceptions, complete regression matrix, verify production-build deep links and asset caching on an authorized preview. Present unresolved gaps and proposed entry-point changes for a release decision.
- **Checks and acceptance** — run all automated suites and manual desktop/mobile, accessibility, offline failure, direct-route and V1 fallback checks. Require evidence for each claimed reference result, explicit scope for unresolved regions, no blocking regressions and recorded approval before production integration.
- **Limits and rollback** — passing samples cannot certify all years. Restore the V1 entry point and prior manifest or revert the integration commit. Keep V1 assets and route available.

#### Phase 7 results

The [interactive atlas](../react-frontend/src/pages/HistoricalMapV2Page.jsx) is now the sole map on the home card. The initial Phase 7 build included both maps. Direct links use signed civil years, for example `/historical-map-v2?year=-31`. The default remains 30 BC. A failed lazy chunk offers a reload at the current URL and a Home link in the main bundle. Data failures stay inside V2 with separate retries.

**Historical review**

The [nine comparisons](../react-frontend/src/data/atlas/checkpoints.js) are available below the map. Buttons jump to the stated years using the existing timeline. Read each source alongside the [release-specific tests](../react-frontend/tests/atlas/coverage.test.js). Textual sources establish chronology and interpretation. The point checks sample the mapped reconstructions. They cannot establish exact borders or fill missing territory. There are 1,230 selectable years and 50 dated events. A year with an active polity somewhere in the viewport can still have extensive gaps.

| Comparison | Local release result and limit |
| --- | --- |
| 754 and 753 BC | Rome has a settlement marker and no Roman territory. The [Palatine settlement evidence](https://colosseo.it/en/itineraries/palatium-living-on-the-palatine-from-the-foundation-of-rome-to-the-modern-age/) predates the traditional founding date. |
| 264 BC | Three peninsular samples fall within the Roman sphere. [The Met’s Italian chronology](https://www.metmuseum.org/toah/ht/04/eust) supports expansion into southern Italy. A shared fill includes allies and does not establish uniform government or a measured area share. |
| 242–241 BC | The western Sicilian sample changes from Carthage to Rome after the [First Punic War](https://www.worldhistory.org/First_Punic_War/). The Syracuse sample stays outside the Roman fill. Its unshaded location alone cannot identify its government. |
| 31–30 BC | The Egyptian core retains its geometry while the controller changes from the Ptolemies to Rome. [Roman Egypt](https://www.metmuseum.org/essays/roman-egypt) places annexation after Actium. |
| 105–106 and 270–275 AD | The northern sample and the Dacia province record agree on annexation and removal. [Dacia](https://www.worldhistory.org/dacia/) describes a gradual withdrawal. The 271 cutoff remains approximate. |
| 117–118 AD | The 117 campaign outline includes the Ctesiphon sample. The solid map uses a later reduced frontier as a proxy. The outline disappears in 118. [Hadrian’s Travels](https://www.worldhistory.org/article/1892/hadrians-travels/) distinguishes maximum reach from withdrawal. The solid year-end layer makes no maximum-area claim. |
| 394–395 AD | The Rome and Anatolia samples shift from the same Roman controller to separate western and eastern courts. [The Met](https://www.metmuseum.org/essays/the-roman-empire-27-b-c-393-a-d) documents the succession after Theodosius. |
| 438–439 AD | The Carthage city record changes from western to Vandal control with the [capture of Carthage](https://www.worldhistory.org/timeline/Vandals/). City ownership is independent of the generalized African outline. |
| 475–476 AD | Western control in Italy ends under the atlas convention. The eastern sample continues under the eastern court. The notes retain [Nepos’s competing claim](https://www.worldhistory.org/Western_Roman_Empire/). The endpoint leaves unresolved Italian control unassigned. |

**Data and attribution**

A fresh build from the pinned local inputs reproduced the political data, manifest and coverage report byte for byte. All 373 political and campaign geometries passed GEOS validity checks. Generation checked 983 contemporaneous pairs for overlapping interiors. The year index matched direct resolution across all civil years in reverse. No historical assets were changed.

- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) supplies public-domain physical geography. Modern coastlines are a reference surface.
- [Cliopatria v0.2.2](https://zenodo.org/records/24518977) lists Ed Chalstrey and James Bennett and CC BY 4.0. Preserve author credit, release links, change notices and the manifest.
- [Pleiades](https://pleiades.stoa.org/downloads) supplies the CC BY 3.0 places. Keep the individual location links, creators and rights in the settlement index.
- [AWMC](https://github.com/AWMC/geodata) lists ODbL 1.0 and OpenStreetMap provenance. The preview serves the original independent 200 AD dataset and license alongside the attribution. Named reference sites remain separate from the anonymous linework.

**Regression results at the end of Phase 7, before retirement of the static map**

- JDK 21, Node 22.20, Vite 8.0.5. Maven passed three tests. The frontend passed both Node scripts, 64 Vitest tests, lint and the production build. Main JS is 146.92 kB gzip. V2 JS is 26.48 kB gzip and V2 CSS is 5.17 kB gzip. The lazy route exceeds the original 16 kB review threshold. Home and V1 requested no atlas bundle or data.
- The [repeatable browser suite](../react-frontend/scripts/atlas/README.md#production-build-regression-checks) passed on local Chrome at 1440 × 1000 and emulated 390 × 844. It covered both home links, year selection and history, deep links, refresh, layer controls, fullscreen and keyboard focus, touch selection, reduced motion, offline playback after loading, ten classic stages, both lightboxes, periods, local and global search, Markdown and internal links. All 13 distinct event articles and five biographies opened with rendered content against Spring Boot. A separate 320 px layout check found no horizontal overflow.
- Simulated missing geographic, political and provincial responses recovered on retry. Blocking the lazy JavaScript chunk still allowed navigation to the classic map. An explicit JSON Accept header kept missing data requests out of Vite’s HTML fallback. The three map assets and accompanying manifests, coverage, AWMC notices and license matched local files. All three data requests returned 304 during conditional revalidation. Vite preview served 4,544,980 bytes uncompressed on cold load. A cold offline launch is unsupported.

**Release checklist**

1. Review the [branch routing configuration](../react-frontend/vercel.json) against the hosting project. It assumes `react-frontend` as the root, Vite output in `dist`, the application at the domain root and a configured `VITE_API_BASE_URL`. Keep API and data requests outside the [SPA rewrites](https://vercel.com/docs/frameworks/frontend/vite). Confirm existing project overrides before rollout.
2. On an authorized hosted preview, check the old map redirect and reload the atlas, a signed year URL, a period, a figure and an event. Confirm real API access. Inspect the response MIME, [compression](https://vercel.com/docs/compression), [cache headers](https://vercel.com/docs/headers/cache-control-headers) and conditional requests. The branch requests a one-day browser cache for the versioned GeoJSON files with revalidation after expiry. Use a new release path for changed data. Confirm missing files return 404. Vite preview does not exercise Vercel’s edge configuration.
3. Check pinch, drag, fullscreen, focus return and playback on physical mobile hardware and another engine. Review uncertain historical regions, claims and source obligations with specialists. Record these findings before a release decision. This implementation was verified locally only.
4. Obtain explicit release approval before merging or deploying. To restore the dual-map build, revert the static map retirement and rebuild from `677d7f5`. To remove the entire Phase 7 change from that state, revert the documentation update, `ac91116`, `cbc3416` and `55a813b` in that order. Phase 6 ends at `49ebf55`.

## 8. Contributor workflow and remaining risks

1. Define the smallest defensible change. Find sources for the event, effective date, affected area and control type separately. Record conflicts and rights before editing.
2. Register source metadata and exact locators. Reuse an existing geometry only when evidence supports the same outline. Otherwise create a version via the pinned pipeline, retaining the original feature keys. Use an event or uncertain label when no defensible polygon exists.
3. Close the prior interval at the effective year and open the next there only if supported. Leave genuine gaps. Version provinces separately, register any new entities, update references and add article links only after validation.
4. Regenerate the release, manifest, credits and coverage report. Inspect the diff for unexpected geometric changes. Add tests for the prior, effective and following year where in scope, plus a nearby unaffected region, reverse seek and gap behavior.
5. Run the phase checks, inspect both screen sizes and obtain historical and licensing review. Commit the data change with its sources and tests. A normal territorial update should require no renderer edits.

**Release risks** — chronology conflicts, period attestations mistaken for occupation, sparse early and late sources, arbitrary borders for alliances, incompatible redistribution terms, source drift, inconsistent coastline detail, geometry winding errors, stale asset versions, broken article targets, mobile performance and inaccessible controls. The safeguards above address these individually. The largest continuing cost is resolving conflicting historical evidence region by region. Preserve uncertainty when that work is incomplete.
