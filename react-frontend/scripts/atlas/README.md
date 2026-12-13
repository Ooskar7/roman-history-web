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
