"""Build the dated atlas from the pinned pilot, Cliopatria and Pleiades records."""
import argparse
import hashlib
import itertools
import json
from pathlib import Path
from zipfile import ZipFile

import shapely
from shapely.geometry import shape, mapping, box

from political import ROOT, INPUTS, require

HERE = Path(__file__).parent
OUTPUT = ROOT / "public/atlas/political-v2"
YEARS = [*range(-754, 0), *range(1, 477)]


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def next_year(year):
    return 1 if year == -1 else year + 1


def read_polities(archive):
    require(digest(archive) == INPUTS["sha256"], "Unexpected Cliopatria release")
    rows = {}
    with ZipFile(archive) as source, source.open("cliopatria.geojson") as stream:
        for i, raw in enumerate(stream, 1):
            if not raw.startswith(b'{ "type": "Feature"'):
                continue
            feature = json.loads(raw.strip().rstrip(b","))
            props = feature["properties"]
            a, b = props["FromYear"], props["ToYear"]
            if props["Type"] == "POLITY" and a <= 476 and b >= -754:
                rows[i] = (props["Name"], a, b, feature["geometry"])
    return rows


# Replace broad source frames only for explicit, independently dated changes.
# Limits are inclusive here. The source line is pinned by archive hash.
REVIEW = {
    "rome": [
        (-338, -338, 426, "republic", "The next Italian frame approximates the Latin settlement."),
        (-241, -240, 638, "punic", "Use the postwar frame for western Sicily from the peace of 241 BC."),
        (-146, -145, 863, "punic", "The next frame approximates the African and Macedonian settlements."),
        (117, 126, 1190, "east", "Use the later reduced extent as a proxy after Hadrian's withdrawal. The campaign outline is shown separately in 117."),
        (166, 183, 1243, "verus", "The next frame avoids treating the raid on Ctesiphon as lasting government."),
        (260, 262, 1317, "crisis", "The eastern command (line 1314) is grouped with Rome before Zenobia’s expansion."),
        (263, 269, 1318, "crisis", "The eastern command (line 1321) is grouped with Rome before Zenobia’s expansion."),
        (270, 270, 1318, "crisis", "The earlier central outline excludes Zenobia's eastern holdings."),
        (271, 271, 1331, "dacia", "Dacia is omitted from the withdrawal window. The Palmyrene proxy is subtracted."),
        (274, 282, 1331, "crisis", "The Gallic outline (line 1313) is reunited with the central government after the surrender."),
    ],
    "carthage": [(-241, -240, 639, "punic", "The peace removed the remaining Punic holdings in Sicily.")],
    "numidia": [(-146, -145, 862, "punic", "Adjacent postwar outline to match the African settlement.")],
    "parthia": [(117, 126, 1193, "east", "Later eastern frame paired with the reduced Roman outline."),
                (166, 183, 1244, "verus", "Adjacent frame avoids a lasting Roman annexation of Ctesiphon.")],
    "gallic": [(260, 260, 1313, "crisis", "The first source outline is applied to the year of the breakaway.")],
    "palmyra": [(270, 271, 1321, "crisis", "Source geography predates the zenith of Zenobia's power.")],
}


def frames(rows, polity):
    selected = {}
    for name, first, last in polity["series"]:
        for line, (title, start, end, _) in rows.items():
            if name != title:
                continue
            for y in range(max(first, start), min(last, end) + 1):
                if y:
                    require(y not in selected, f"Ambiguous source for {title} {y}")
                    selected[y] = (line, None, "")
    for first, last, line, source, note in REVIEW.get(polity["id"], []):
        for y in range(first, last + 1):
            selected[y] = (line, source, note)
    for (line, source, note), group in itertools.groupby(sorted(selected), key=selected.get):
        years = list(group)
        require(len(years) == sum(years[0] <= y <= years[-1] for y in YEARS), "Disjoint source")
        yield years[0], years[-1], line, source, note


def expand(rows, collection, catalog):
    for polity in read(HERE / "polities.json"):
        pid = polity["id"]
        region = f"domain-{pid}"
        if not any(entity["id"] == pid for entity in catalog["entities"]):
            catalog["entities"].append({key: polity[key] for key in ("id", "name", "color")})
        catalog["regions"].append({"id": region, "name": polity["name"]})
        for a, b, line, source, note in frames(rows, polity):
            name, start, end, raw = rows[line]
            require(name in [item[0] for item in polity["series"]], line)
            key = f"clio-{line}"
            geom = shape(raw)
            require(geom.is_valid and not geom.is_empty and box(-180, -90, 180, 90).covers(geom), key)
            if pid == "rome" and a in (260, 263, 274):
                addition = {260: 1314, 263: 1321, 274: 1313}[a]
                key += f"-plus-{addition}"
                geom = geom.union(shape(rows[addition][-1]))
            if pid == "rome" and a == 271:
                key += "-minus-1321"
                # Leave a two-grid-unit seam to prevent rounding across the shared edge.
                geom = geom.difference(shape(rows[1321][-1]).union(shape(rows[1336][-1])).buffer(.00002))
            if pid == "vandals" and line == 1716:
                # The sack of Rome was a raid, not a transfer of central Italy.
                key += "-no-raid"
                geom = shapely.multipolygons([part for part in shapely.get_parts(geom) if part.bounds[3] < 41])
                note += " The separate polygon around Rome is excluded as a raid."
            if not any(f["id"] == key for f in collection["features"]):
                add_shape(collection, key, line, name, start, end, geom)
                if "label" in polity:
                    label, x, y = polity["label"]
                    if geom.contains(shapely.Point(x, y)):
                        collection["features"][-1]["properties"].update(label=label, labelPoint=[x, y])
            sources = list(dict.fromkeys(["cliopatria", *polity.get("sources", []), *([source] if source else [])]))
            catalog["control"].append({
                "id": f"{pid}-{a}", "regionId": region, "geometryId": key,
                "controllerId": pid, "controlType": "polity", "validFrom": a, "validUntil": next_year(b),
                "sourceIds": sources, "confidence": "low" if note or pid in ("west","vandals") else "medium",
                "historicalNotes": (polity["note"] + " " + note).strip(),
            })
    name, start, end, raw = rows[1188]
    add_shape(collection, "campaign-117", 1188, name, start, end, shape(raw))


def add_shape(collection, key, line, name, start, end, geom):
    result = shapely.orient_polygons(shapely.set_precision(geom, .00001))
    require(result.is_valid and result.geom_type in ("Polygon", "MultiPolygon") and not result.is_empty, key)
    props = {"sourceId": "cliopatria", "line": line, "sourceName": name,
             "from": max(-754, start), "through": min(476, end or -1),
             "originalDates": [start, end], "precision": "approximate"}
    collection["features"].append({"type": "Feature", "id": key, "properties": props, "geometry": mapping(result)})


def audit(collection, catalog):
    shapes = {f["id"]: shape(f["geometry"]) for f in collection["features"]}
    # Only contemporaneous pairs can compete. Bind this audit to the exact
    # published intervals, and rerun it whenever ownership or geometry changes.
    tested = set()
    conflicts = []
    for left, right in itertools.combinations(catalog["control"], 2):
        if max(left["validFrom"], right["validFrom"]) >= min(left["validUntil"], right["validUntil"]):
            continue
        a, b = left["geometryId"], right["geometryId"]
        if (a, b) in tested:
            continue
        tested.add((a, b))
        if shapes[a].relate_pattern(shapes[b], "T********"):
            conflicts.append([a, b, round(shapes[a].intersection(shapes[b]).area, 8)])
    require(not conflicts, f"Concurrent geometries overlap: {conflicts}")
    collection["checkedPairs"] = sorted(tested)


def place_record(folder, pid):
    path = folder / "pleiades" / f"{pid}.json"
    doc = read(path)
    require(str(doc["id"]) == str(pid) and "Attribution 3.0" in doc["rights"], pid)
    # First certain ancient representative Point in the pinned release.
    # Skip modern markers (e.g. Antakya) and never compute bbox centers.
    points = [loc for loc in doc["locations"] if loc["geometry"]["type"] == "Point"
              and loc["associationCertainty"] == "certain" and "representative" in loc["locationType"]
              and (loc["start"] or 0) <= 476]
    point = points[0] if points else None
    if not point:
        # Manually checked gazetteer representative points at city scale.
        require(pid in (423025, 579885, 462503, 599612, 520998), f"Review location: {pid}")
    coords = point["geometry"]["coordinates"] if point else doc["reprPoint"]
    credit = list(dict.fromkeys(p["name"] for obj in [doc, point or {}]
                  for p in obj.get("creators", []) + obj.get("contributors", []) if p.get("name")))
    return {
        "title": doc["title"], "url": doc["uri"], "creators": credit, "rights": doc["rights"],
        "coordinates": [round(x, 6) for x in coords], "location": point["id"] if point else "reprPoint",
        "radius": point["accuracy_value"] if point else None, "sha256": digest(path)
    }


def history(folder, catalog):
    data = read(HERE / "history.json")
    catalog["sources"].extend(dict(zip(("id", "title", "creator", "url", "locator"), record, strict=True))
                              for record in data["sources"])
    catalog["sources"].append({
        "id": "pleiades", "title": "Pleiades v4.1", "creator": "Pleiades contributors",
        "url": "https://github.com/isawnyu/pleiades.datasets/releases/tag/v4.1",
        "locator": "Place records and individual location credits below",
        "license": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
        "changes": "Selected coordinates rounded to six decimal places. Labels and display periods are editorial."
    })
    catalog["places"] = []
    for key, pid, name, first, last, note in read(HERE / "places.json"):
        catalog["places"].append({
            "id": f"place-{key}-{first}", "site": key, "name": name, "validFrom": first,
            "validUntil": next_year(last), "sourceIds": ["pleiades"], "historicalNotes": note,
            "confidence": "medium", **place_record(folder, pid)
        })
    catalog["provinces"] = [
        {"id": f"province-{key}-{first}", "province": key, "name": name,
         "validFrom": first, "validUntil": next_year(last), "anchor": site,
         "sourceIds": [source], "historicalNotes": note, "confidence": "medium"}
        for key, name, first, last, site, source, note in data["provinces"]
    ]
    for event in catalog["events"]:
        event["site"] = {"actium": "actium", "annexation": "alexandria"}[event["id"]]
    for year, title, summary, sources, site, *article in data["events"]:
        catalog["events"].append({
            "id": f"event-{year}", "year": year, "title": title, "summary": summary,
            "sourceIds": sources.split(), "site": site,
            **({"articleId": "event:" + article[0]} if article else {})
        })
    catalog["events"].sort(key=lambda event: event["year"])
    catalog["campaigns"] = [{
        "id": "trajan-reach", "geometryId": "campaign-117", "validFrom": 117, "validUntil": 118,
        "name": "Trajan’s campaign reach", "sourceIds": ["cliopatria", "trajan", "east"],
        "confidence": "low", "historicalNotes": "The dashed outline is a wartime reference only."
    }]
    catalog["cityControl"] = [
        {"id": "punic-port", "site": "carthage", "controllerId": "carthage", "validFrom": -500,
         "validUntil": -146, "sourceIds": ["punic", "pleiades"], "confidence": "high",
         "historicalNotes": "Punic city before its destruction."},
        {"id": "western-port", "site": "carthage", "controllerId": "west", "validFrom": 395,
         "validUntil": 439, "sourceIds": ["empire", "vandals"], "confidence": "high",
         "historicalNotes": "Carthage remained under western rule until the Vandal capture."},
        {"id": "vandal-port", "site": "carthage", "controllerId": "vandals", "validFrom": 439,
         "validUntil": 477, "sourceIds": ["vandals"], "confidence": "high",
         "historicalNotes": "The capture of the city is documented separately from the approximate African outline."},
    ]


def publish(folder, collection):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    asset = OUTPUT / "territories.geojson"
    asset.write_text(json.dumps(collection, separators=(",", ":"), ensure_ascii=False, allow_nan=False) + "\n")
    urls = {place["url"].split("/")[-1] for place in collection["catalog"]["places"]}
    base = "https://raw.githubusercontent.com/isawnyu/pleiades.datasets/v4.1/data/json/"
    manifest = {
        "release": OUTPUT.name, "asset": asset.name, "sha256": digest(asset), "bytes": asset.stat().st_size,
        "processing": "scripts/atlas/expand.py", "archive": INPUTS["archive"], "archiveHash": INPUTS["sha256"],
        "credit": collection["credit"], "places": [
            {"url": base + "/".join(pid[:-2]) + f"/{pid}.json",
             "sha256": digest(folder / "pleiades" / f"{pid}.json")} for pid in sorted(urls)
        ]
    }
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    report = []
    for first, last in [(-754, -510), (-509, -28), (-27, 234), (235, 283), (284, 394), (395, 476)]:
        years = [y for y in YEARS if first <= y <= last]
        counts = {"from": first, "through": last, "years": len(years)}
        for layer in ("control", "provinces", "places"):
            records = collection["catalog"][layer]
            counts[layer] = sum(any(r["validFrom"] <= y < r["validUntil"] for r in records) for y in years)
        counts["eventYears"] = len({e["year"] for e in collection["catalog"]["events"] if e["year"] in years})
        report.append(counts)
    (OUTPUT / "coverage.json").write_text(json.dumps(report, indent=2) + "\n")
    print(manifest["bytes"], manifest["sha256"])
    print({k:len(v) for k,v in collection["catalog"].items() if isinstance(v,list)})


def build(folder):
    collection = read(ROOT / "public/atlas/political-v1/territories.geojson")
    catalog = read(ROOT / "src/data/atlas/political.json")
    catalog["release"] = collection["release"] = OUTPUT.name
    collection["catalog"] = catalog
    collection["credit"]["changes"] = ("Selected and rounded historical outlines. Some dates are reassigned, "
        "a campaign footprint is separated, and third- and fifth-century frames are edited. See individual notes.")
    credit = next(s for s in catalog["sources"] if s["id"] == collection["credit"]["id"])
    credit.update(collection["credit"])
    expand(read_polities(folder / "cliopatria.geojson.zip"), collection, catalog)
    audit(collection, catalog)
    history(folder, catalog)
    return collection


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder
    result = build(folder)
    publish(folder, result)
