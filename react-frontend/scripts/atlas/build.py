"""Build the static atlas from pinned Natural Earth archives. See README.md."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

import shapefile
import shapely
from shapely.geometry import box, mapping, shape

RELEASE = "physical-v1"
OUTPUT = Path(__file__).resolve().parents[2] / "public" / "atlas" / RELEASE
# All four edges are outside the inverse-projected viewport. Clipping the
# source farther out keeps artificial edges out of the coastline stroke.
WINDOW = box(-44, 8, 88, 67)
SOURCES = {
    "land": ("land", "4.1.0", "0b8e670cf80dce9cbebe2a193bc44ba5602758c22e1fa603980553646d7ff162"),
    "coast": ("coastline", "4.1.0", "640f805509b822f57f4840a2e18d9ff2412cf1cf6976124701c2789436166fde"),
    "rivers": ("rivers_lake_centerlines", "5.0.0", "c607d9d7e7702827a7996fff6dc17b87a338c5ed3b52d12c402e0c9669cc7b56"),
    "lakes": ("lakes", "5.0.0", "f28d42c286d96b57a17aac2cbeb432f8c65532c20063495711fbc64e24666df3"),
    "tiber": ("rivers_lake_centerlines", "5.0.0", "ded71b01870855ccfe19b51f2ec14c9bb48fae23c0e9f3c11974d426433b5c38"),
    "seas": ("geography_marine_polys", "5.1.0", "9e460b9fe2566d3f466d69096348953f5348bab63ce1328c94c3072b9f48eef1"),
}
CLASSES = {
    "land": {"Land"}, "coast": {"Coastline"},
    "rivers": {"River", "Lake Centerline"}, "lakes": {"Lake", "Alkaline Lake"},
}
SEA_NAMES = {"North Atlantic Ocean", "North Sea", "Mediterranean Sea", "Black Sea", "Caspian Sea", "Persian Gulf"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(geometry, key):
    require(not geometry.is_empty and geometry.is_valid, f"{key}: {shapely.is_valid_reason(geometry)}")
    require(box(-180, -90, 180, 90).covers(geometry), f"{key}: coordinates outside WGS84")


def prepare(geometry, layer, key):
    verify(geometry, key)
    clipped = geometry.intersection(WINDOW)
    if layer == "seas":
        # Use the centroid within the eastern Atlantic for its very broad polygon.
        if key == "seas-3":
            clipped = clipped.intersection(box(-30, 30, 0, 60))
        clipped = clipped.centroid
        require(geometry.covers(clipped), f"{key}: label outside water")

    # D3 interpolates long edges on a sphere. Subdivide long crop seams
    # before export so parallels cannot bow back into the visible map.
    dense = shapely.segmentize(clipped, 1)
    rounded = shapely.set_precision(dense, 0.00001, mode="pointwise")
    result = shapely.orient_polygons(shapely.remove_repeated_points(rounded))
    verify(result, key)
    require(result.geom_type == clipped.geom_type, f"{key}: geometry changed type")
    require(len(shapely.get_parts(result)) == len(shapely.get_parts(clipped)), f"{key}: lost part")
    return result


def read_layer(folder, layer, source):
    name, version, checksum = source
    scale = "10m" if layer == "tiber" else "50m"
    stem = f"ne_{scale}_{name}"
    path = folder / f"{stem}.zip"
    require(hashlib.sha256(path.read_bytes()).hexdigest() == checksum, f"{path}: hash mismatch")
    with ZipFile(path) as archive:
        require(archive.read(stem + ".VERSION.txt").decode().strip() == version, f"{stem}: version")
        crs = archive.read(stem + ".prj").decode()
        require('GEOGCS[' in crs and 'WGS_1984' in crs and 'UNIT["Degree"' in crs, f"{stem}: CRS")

    features = []
    nulls = []
    vertices = 0
    with shapefile.Reader(str(path)) as reader:
        for record in reader.iterShapeRecords():
            # Use source record numbers, including null shapes, for stable provenance.
            number = record.shape.oid + 1
            key = f"{layer}-{number}"
            if record.shape.shapeType == shapefile.NULL:
                nulls.append(number)
                continue
            vertices += len(record.shape.points)
            if layer == "tiber":
                if record.record.name_en != "Tiber":
                    continue
                require(number == 899 and record.record.featurecla == "River", key)
            elif layer == "seas":
                if record.record.name not in SEA_NAMES:
                    continue
            elif record.record.featurecla not in CLASSES[layer]:
                continue
            if not WINDOW.intersects(box(*record.shape.bbox)):
                continue
            geometry = shape(record.shape)
            if not WINDOW.intersects(geometry):
                continue
            result = prepare(geometry, layer, key)
            properties = {"layer": "rivers" if layer == "tiber" else layer}
            if layer == "seas":
                properties["name"] = record.record.name
            features.append({"type": "Feature", "id": key, "properties": properties, "geometry": mapping(result)})

        require(nulls == ([461] if layer == "rivers" else []), f"{stem}: unexpected nulls {nulls}")
        metadata = {
            "url": f"https://naturalearth.s3.amazonaws.com/{scale}_physical/{path.name}",
            "version": version, "sha256": checksum, "sourceRecords": len(reader),
            "sourceVertices": vertices, "nullRecords": nulls,
            "regionalFeatures": len(features),
            "regionalVertices": sum(int(shapely.get_num_coordinates(shape(f["geometry"]))) for f in features),
        }
    return features, metadata


def build(folder):
    sources = {}
    layers = {}
    for layer, source in SOURCES.items():
        layers[layer], sources[layer] = read_layer(folder, layer, source)
    require(len(layers["tiber"]) == 1, "Missing Tiber")
    require({f["properties"]["name"] for f in layers["seas"]} == SEA_NAMES, "Missing sea labels")

    # Cross-check the separate coastline, then avoid shipping duplicate vertices.
    land = shapely.union_all([shape(f["geometry"]) for f in layers["land"]])
    coast_buffer = land.boundary.buffer(0.0001)
    shapely.prepare(coast_buffer)
    for feature in layers.pop("coast"):
        require(coast_buffer.covers(shape(feature["geometry"])), feature["id"])
    features = [f for layer in layers.values() for f in layer]
    require(len({f["id"] for f in features}) == len(features), "Duplicate feature IDs")
    data = {"type": "FeatureCollection", "release": RELEASE, "features": features}
    payload = (json.dumps(data, allow_nan=False, separators=(",", ":")) + "\n").encode()
    manifest = {
        "release": RELEASE, "asset": "base.geojson", "sha256": hashlib.sha256(payload).hexdigest(),
        "bytes": len(payload), "features": len(features), "bounds": WINDOW.bounds,
        "credit": "Made with Natural Earth, 1:50m physical vectors and 1:10m Tiber",
        "license": "Public domain", "terms": "https://www.naturalearthdata.com/about/terms-of-use/",
        "processing": "scripts/atlas/build.py", "sources": sources,
    }
    OUTPUT.mkdir(parents=True, exist_ok=True)
    (OUTPUT / "base.geojson").write_bytes(payload)
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(RELEASE, len(features), "features", len(payload), "bytes", manifest["sha256"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive_directory", type=Path)
    build(parser.parse_args().archive_directory)
