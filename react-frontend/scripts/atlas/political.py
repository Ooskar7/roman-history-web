"""Reproduce the political pilot from the pinned Cliopatria GeoJSON archive."""
import argparse
import hashlib
import itertools
import json
from pathlib import Path
from zipfile import ZipFile

import shapely
from shapely.geometry import box, mapping, shape

ROOT = Path(__file__).resolve().parents[2]
INPUTS = json.loads((ROOT / "scripts/atlas/political-inputs.json").read_text())
CATALOG = json.loads((ROOT / "src/data/atlas/political.json").read_text())
OUTPUT = ROOT / "public/atlas" / CATALOG["release"]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_rows(archive):
    require(hashlib.sha256(archive.read_bytes()).hexdigest() == INPUTS["sha256"], "Archive hash mismatch")
    wanted = {(row["name"], row["from"], row["through"]) for row in INPUTS["shapes"]}
    # Check the adjacent frames used to assess the 31 BC Egyptian outline.
    wanted.update({("Ptolemaic Kingdom", -50, -32), ("Ptolemaic Kingdom", -31, -31)})
    rows = {}
    with ZipFile(archive) as source, source.open("cliopatria.geojson") as stream:
        # This specific release has one feature per line. Record original line numbers.
        header = b"".join(next(stream) for _ in range(5))
        require(b"CRS84" in header and b'"features": [' in header, "Unexpected CRS or layout")
        for line, raw in enumerate(stream, 6):
            if not raw.startswith(b'{ "type": "Feature"'):
                continue
            feature = json.loads(raw.strip().rstrip(b","))
            props = feature["properties"]
            key = props["Name"], props["FromYear"], props["ToYear"]
            if props["Type"] != "POLITY" or key not in wanted:
                continue
            require(key not in rows, f"Ambiguous source {key}")
            geom = shape(feature["geometry"])
            require(geom.geom_type in ("Polygon", "MultiPolygon"), f"Wrong type {key}")
            require(not geom.is_empty and geom.is_valid and box(-180, -90, 180, 90).covers(geom), key)
            rows[key] = (line, geom)
    require(rows.keys() == wanted, f"Missing rows {wanted - rows.keys()}")
    return rows


def build(archive):
    rows = read_rows(archive)
    _, early = rows["Ptolemaic Kingdom", -50, -32]
    _, broad = rows["Ptolemaic Kingdom", -31, -31]
    _, core = rows["Ptolemaic Kingdom", -30, -28]
    require(early.equals(core), "Egypt outlines differ across adjacent frames")
    require(broad.intersection(core).area / core.area > 0.999, "Review Egyptian core in 31 BC")

    features = []
    geometry = {}
    for selector in INPUTS["shapes"]:
        key = selector["id"]
        require(key not in geometry, f"Duplicate geometry {key}")
        line, raw = rows[selector["name"], selector["from"], selector["through"]]
        rounded = shapely.set_precision(raw, 0.00001, mode="pointwise")
        geom = shapely.orient_polygons(shapely.remove_repeated_points(rounded))
        require(geom.is_valid and not geom.is_empty, f"Invalid result for {key}")
        require(shapely.get_num_geometries(geom) == shapely.get_num_geometries(raw), key)
        geometry[key] = geom
        features.append({
            "type": "Feature", "id": key, "geometry": mapping(geom),
            "properties": {
                "sourceId": INPUTS["sourceId"], "line": line, "precision": "approximate",
                "sourceName": selector["name"], "from": selector["from"], "through": selector["through"],
                "inputVertices": int(shapely.get_num_coordinates(raw)),
                "outputVertices": int(shapely.get_num_coordinates(geom)),
            },
        })

    # Edge contacts are fine. Keep positive-area intersections for the temporal
    # validator so that an edit to a control interval needs no GIS at runtime.
    overlaps = [[a, b] for a, b in itertools.combinations(geometry, 2)
                if geometry[a].intersection(geometry[b]).area > 0]
    credit = next(s for s in CATALOG["sources"] if s["id"] == INPUTS["sourceId"])
    collection = {
        "type": "FeatureCollection", "release": CATALOG["release"],
        "credit": credit, "overlaps": overlaps, "features": features,
    }
    data = (json.dumps(collection, allow_nan=False, separators=(",", ":")) + "\n").encode()
    manifest = {
        "release": CATALOG["release"], "asset": "territories.geojson",
        "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data),
        "processing": "scripts/atlas/political.py", "source": INPUTS, "credit": credit,
    }
    OUTPUT.mkdir(parents=True, exist_ok=True)
    (OUTPUT / "territories.geojson").write_bytes(data)
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(manifest["release"], len(geometry), "shapes", len(data), "bytes", manifest["sha256"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    build(parser.parse_args().archive)
