# Physical atlas data

The application serves the committed GeoJSON. Python, network access and shapefiles are only needed to rebuild it. Run from `react-frontend` with Python 3.12. This release was built on 13 December 2026 using the pinned wheels in requirements.txt.

```sh
work=$(mktemp -d)
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install --only-binary=:all: -r scripts/atlas/requirements.txt
for layer in land coastline rivers_lake_centerlines lakes geography_marine_polys
do
  file="ne_50m_${layer}.zip"
  curl -fsSL "https://naturalearth.s3.amazonaws.com/50m_physical/$file" -o "$work/$file" || exit 1
done
curl -fsSL "https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip" -o "$work/ne_10m_rivers_lake_centerlines.zip"
"$work/venv/bin/python" scripts/atlas/build.py "$work"
git diff --exit-code -- public/atlas/physical-v1
```

[Made with Natural Earth](https://www.naturalearthdata.com/downloads/50m-physical-vectors/). The 1:50m physical vectors and [1:10m rivers](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) are [public domain](https://www.naturalearthdata.com/about/terms-of-use/). The [release manifest](../../public/atlas/physical-v1/manifest.json) records URLs, archive versions, SHA-256, source and regional counts and the output hash. The downloaded land and coastline archives identify themselves as 4.1.0, despite the catalog listing 4.0.0. Stop on any hash mismatch and review the new source before cutting a new release. Keep the loader, tests and manifest in sync. Never overwrite a published version with changed bytes.

## Processing

- Read WGS84 longitude/latitude pairs with PyShp, using one-based original record numbers in layer-prefixed feature IDs. Preserve record alignment and report the one known null river shape (461). Retain River and Lake Centerline paths, Lake and Alkaline Lake polygons. Omit Canal and Reservoir classifications. These are modern, generalized physical features. They do not reconstruct ancient shorelines or waterways.
- The 1:50m archive lacks the Tiber. Include only the Tiber (Tevere, record 899) from 1:10m, retaining its own source prefix in the rivers layer. Its modern mouth extends beyond the coarser coast. Clip river strokes to land in the SVG without altering source coordinates.
- Validate regional inputs using GEOS via Shapely. Clip to the padded geographic window in the manifest, outside the visible conic projection. Subdivide long crop seams at one degree for D3 spherical projection. Round to five decimal places, remove repeated consecutive points, orient polygon rings per RFC 7946 and validate again. No additional simplification or polygon repair. Check the regional coastline against the dissolved land boundary within 0.0001 degrees. Ship only land outlines.
- Derive six geographic label anchors from marine polygon centroids. Restrict the North Atlantic centroid calculation to the eastern portion in the map. Retain the English source name. Text offsets in SVG are typographic adjustments.
- Output only the layer key, stable source ID, label name where needed and geometry. No political, administrative or temporal data. Manual review should check the British Isles, Sicily, Aegean, Nile delta, Black Sea, Caspian Sea and Persian Gulf at desktop and mobile widths, plus gaps at the viewport edges.

## Political pilot

Reuse the temporary environment above. The rebuild needs the pinned data archive, not the complete release with images.

```sh
curl -fsSL "https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/v0.2.2/cliopatria.geojson.zip" -o "$work/cliopatria.geojson.zip"
"$work/venv/bin/python" scripts/atlas/political.py "$work/cliopatria.geojson.zip"
npm test
git diff --exit-code -- public/atlas/political-v1
```

[Cliopatria v0.2.2](https://doi.org/10.5281/zenodo.24518977), Ed Chalstrey and James Bennett, Seshat Global History Databank. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) under the [data license](https://github.com/Seshat-Global-History-Databank/cliopatria/blob/v0.2.2/LICENSE.md). See the [methods paper](https://doi.org/10.1038/s41597-025-04516-9) for limitations of the underlying atlas reconstructions. The Met and World History Encyclopedia are textual references only. No article text or artwork is redistributed.

[Inputs](political-inputs.json) select unique POLITY features by source name and inclusive years. [Output manifest](../../public/atlas/political-v1/manifest.json) records the release, archive, hash, selectors, credits and derived file hash. The derived GeoJSON contains one-based source line numbers, source dates and vertex counts. Geometry is CRS84, longitude then latitude, with five decimal places, consecutive duplicates removed and rings oriented per RFC 7946. No frontier was redrawn. Modern land clips the display only. Shapely verifies validity and records positive-area overlaps before projection. Only the two successive Roman extents intersect. Runtime validation rejects overlapping exclusive control in time and space. Run the tests after every data edit.

### Editorial review for 31–28 BC

- Lines 989 (50–32 BC) and 1044 (30–28 BC) have identical Egyptian polygons. The much broader Ptolemaic feature on line 1042 (31 BC) contains over 99.9% of that shared shape by planar coordinate area. This is a geometric consistency check, with no inference about the percentage of ancient territory controlled. For the 31 BC comparison use the shared core as an explicit approximation, omitting the wider claims.
- For 30–28 BC keep the same outline but override the source polity name. [The Met’s Egyptian chronology](https://www.metmuseum.org/toah/ht/04/afe) distinguishes Actium from annexation, and [Roman Egypt](https://www.metmuseum.org/essays/roman-egypt) supports Roman control from 30 BC. These texts establish the change in government, not precise boundaries.
- Lines 1039 and 1043 provide the wider Roman frames. The source splits the civil war geography in 31 BC, so eastern omissions are gaps in this reconstruction. Use the neutral name Rome throughout. This does not date the start of the Principate, imply every shaded area was a province, or establish that Rome first acquired every eastern territory in 30 BC.
- Lines 988 and 992 represent Judea and Nabataea. [Herod](https://www.worldhistory.org/Herod_the_Great/) supports a local king and a separate Roman client relationship. [The Met on Petra](https://www.metmuseum.org/essays/nabataean-kingdom-and-petra) supports the neighboring kingdom. Neither broad outline resolves annual changes.

### Extending the data

Edit [political.json](../../src/data/atlas/political.json) for entities, regions, dated control, relationships, events and citations. IDs must be unique within their collections. Each exclusive rule requires a region, geometry, controller, confidence, historical notes and evidence including the geometry source. A bounded unknown can omit the shape and must have a null controller. Contested rules need a null controller and at least two claimant IDs. An uncovered year always stays unassigned.

Use signed civil dates without zero. The end of the selected year is the reference instant. The app’s validFrom is inclusive and validUntil exclusive. The end sentinel 477 closes the last selectable year. A continuation requires evidence. Keep relationship intervals within their subject’s control. For a new geometry version, add a selector under a new ID, rerun preprocessing and review intersections. Ownership edits on existing outlines need no GIS rebuild. Release new geometry or updated bundled credits under a new version. Add scoped tests immediately before, at and after the change, plus an uncovered year and a reverse seek.

## Expanded release (Phase 5)

The current loader uses [political-v2](../../public/atlas/political-v2/manifest.json). The pilot above remains a pinned input and regression fixture. Rerun the expanded build after changing any source data, including the pilot. Keep the temporary environment, Cliopatria archive and dependencies from the earlier steps. From the frontend directory, download the exact Pleiades inputs and check their hashes.

```sh
"$work/venv/bin/python" - "$work" <<'PY'
import hashlib, json, pathlib, sys, urllib.request
folder = pathlib.Path(sys.argv[1]) / "pleiades"
folder.mkdir(exist_ok=True)
manifest = json.loads(pathlib.Path("public/atlas/political-v2/manifest.json").read_text())
for item in manifest["places"]:
    url = item["url"]
    data = urllib.request.urlopen(url, timeout=60).read()
    if hashlib.sha256(data).hexdigest() != item["sha256"]:
        raise ValueError(url)
    (folder / url.split("/")[-1]).write_bytes(data)
PY
"$work/venv/bin/python" scripts/atlas/expand.py "$work"
npm test
git diff --exit-code -- public/atlas/political-v2
```

- [polities.json](polities.json) contains the POLITY names and inclusive windows to retain. The optional label is text, longitude and latitude. A label anchor must fall inside the dated source geometry. [expand.py](expand.py) checks the source hash, retains original dates and line numbers, applies the reviewed exceptions, orients polygons, rounds to five decimals and checks **every pair that coexists** for intersecting interiors with GEOS. The runtime rejects competing claims or newly concurrent pairs absent from this audit. Regenerate the data after changing dates. Relations and campaign references never participate in exclusive control.
- The two source rows ending at the non-civil zero boundary (1034 and 1063) are clipped to 1 BC. Both succeeding rows start in 1 AD. Raw endpoints survive in `originalDates`. No date is shifted. The presentation uses civil years clipped to the atlas window. The [coverage report](../../public/atlas/political-v2/coverage.json) counts years with at least one active record, irrespective of how much area that record covers.
- [history.json](history.json) has source tuples of ID, title, creator, URL and locator. Event tuples contain signed year, title, summary, space-separated source IDs, optional related site and optional event slug from the app registry. The ring marks an associated site, not a battlefield coordinate. Province tuples contain stable unit ID, dated name, inclusive first and last **display** years, reference site, source ID and scope note. One unit can have multiple non-overlapping names. Presence of an administrative name never determines political control. The gold diamond is drawn only when the related site is also displayed.
- [places.json](places.json) contains site key, [Pleiades v4.1](https://github.com/isawnyu/pleiades.datasets/releases/tag/v4.1) ID, display name, inclusive display dates and context. Each new site requires a reviewed JSON file in the temporary pleiades directory. Retain all creator, contributor and rights metadata. See [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The atlas uses the first certain representative point from the pinned ancient locations, excluding modern Antakya. Rome, Athens, Syracuse, Ephesus and Constantinople use reviewed city-scale representative points from the gazetteer. No box centroid is calculated. These editorial windows are deliberately selective and cannot establish continuous occupation, a precise foundation date or territorial control. Site-specific ownership requires a separate cited rule.
- The [AWMC provincial line layer](../../public/atlas/awmc-200/README.md) is shipped unchanged with its own license and download link. Keep it independent. Its ca. AD 200 lines are projected on the same base only for that year. The post-Diocletian file has no securely established single year here and is excluded. No named province polygons were inferred.
- The [Phase 5 report](../../../docs/HISTORICAL_MAP_V2_PLAN.md#phase-5-results) lists representative checks and exclusions. For a new release, retain previous assets and update the loader version, audit, manifest, coverage counts and transition tests together.

## Production build regression checks

The [preview check](check_preview.py) exercises the built application against a running local Spring Boot service. It uses Python Playwright and installed Chrome. It does not publish the build. The optional test dependency is separate from the GIS environment and the web bundle.

1. From `backend/`, run `mvn test` and start `mvn spring-boot:run -Dspring-boot.run.arguments=--server.address=127.0.0.1` with JDK 21.
2. From `react-frontend/`, run `npm ci`, `npm run lint`, `npm test` and `VITE_API_BASE_URL=http://localhost:8080/api npm run build` with Node 22.20. Start `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`.
3. In a separate shell in `react-frontend/`, run the following with a temporary virtual environment or reuse an existing Playwright installation.

```sh
work=$(mktemp -d)
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install playwright==1.51.0
"$work/venv/bin/python" scripts/atlas/check_preview.py
```

The check verifies that home offers only the interactive atlas at desktop and emulated mobile sizes. It also checks that old map bookmarks open the atlas at the requested year. It tests a comparison, Back, a direct URL and refresh, layer switches, fullscreen, focus return, offline playback after loading, search, article links and the article lightbox. It also checks the built files against the public originals, conditional requests, a missing data URL, independent layer retries and the Home link after a blocked JavaScript chunk. Use `--base http://127.0.0.1:PORT` for another local preview port. Run without Python's optimization flag so assertions stay enabled.

Vite preview and Vercel handle routing and caching separately. See the [release checklist](../../../docs/HISTORICAL_MAP_V2_PLAN.md#phase-7-results) for hosted checks and rollback.
