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
