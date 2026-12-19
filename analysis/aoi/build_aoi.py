"""Build analysis/aoi/aoi.geojson from the raw boundary files in analysis/aoi/raw.

Sources are documented in analysis/aoi/SOURCES.md. Run from the analysis folder:
    ../.venv/Scripts/python aoi/build_aoi.py
"""
import json
from pathlib import Path

import numpy as np
import pyproj
from shapely import transform as shp_transform
from shapely.geometry import Point, mapping, shape

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"

# id, display name, type, raw file
AREAS = [
    ("alam_sutera", "Alam Sutera", "study", "alam_sutera"),
    ("bsd_city", "BSD City", "township", "bsd_city"),
    ("gading_serpong", "Gading Serpong", "township", "gading_serpong"),
    ("lippo_karawaci", "Lippo Karawaci", "township", "lippo_karawaci"),
    ("bintaro_jaya", "Bintaro Jaya", "township", "bintaro_jaya"),
    ("jakarta", "Jakarta", "urban", "jakarta"),
    ("tangerang_city", "Tangerang City", "urban", "tangerang_city"),
]

# Rural reference: 10 km circle in rural Lebak/Pandeglang, chosen in Milestone 1
# (lowest NO2 and built-up share of the lowland-ish candidates; see SOURCES.md).
RURAL_CENTER = (106.12, -6.72)
BUFFER_M = 10_000
SIMPLIFY_M = 10  # metres; keeps files small without visible change

to_utm = pyproj.Transformer.from_crs(4326, 32748, always_xy=True)
to_wgs = pyproj.Transformer.from_crs(32748, 4326, always_xy=True)


def project(geom, tf):
    return shp_transform(geom, lambda xy: np.column_stack(tf.transform(xy[:, 0], xy[:, 1])))


def feature(id_, name, type_, geom_utm, **extra):
    geom = project(geom_utm.simplify(SIMPLIFY_M, preserve_topology=True), to_wgs)
    # One label point per area, inside its largest part (multipolygons would otherwise repeat the label).
    largest = max(getattr(geom, "geoms", [geom]), key=lambda g: g.area)
    lp = largest.representative_point()
    props = {"id": id_, "name": name, "type": type_,
             "areaKm2": round(geom_utm.area / 1e6, 1), "label": [round(lp.x, 5), round(lp.y, 5)], **extra}
    return {"type": "Feature", "properties": props, "geometry": mapping(geom)}


def main():
    feats = []
    for id_, name, type_, raw in AREAS:
        fc = json.loads((RAW / f"{raw}.geojson").read_text())
        utm = project(shape(fc["features"][0]["geometry"]), to_utm).buffer(0)
        feats.append(feature(id_, name, type_, utm))
        if id_ == "alam_sutera":
            feats.append(feature("alam_sutera_10km", "Alam Sutera (10 km area)", "study",
                                 utm.centroid.buffer(BUFFER_M, 64), buffer="10km"))

    rural = project(Point(*RURAL_CENTER), to_utm).buffer(BUFFER_M, 64)
    feats.append(feature("rural_lebak", "Rural reference (Lebak)", "rural", rural))

    out = {"type": "FeatureCollection", "features": feats}

    # Display version for the web map: close small gaps between OSM fragments and drop slivers, so the
    # outlines read as one shape. Analysis still uses the exact polygons in aoi.geojson.
    from shapely.geometry import MultiPolygon, Polygon
    disp = []
    for f in feats:
        g = project(shape(f["geometry"]), to_utm)
        if f["properties"]["type"] in ("study", "township") and "buffer" not in f["properties"]:
            g = g.buffer(220, join_style=2).buffer(-220, join_style=2)
            parts = [Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 400_000])
                     for p in getattr(g, "geoms", [g]) if p.area > 150_000]
            g = MultiPolygon(parts) if len(parts) > 1 else parts[0]
            g = g.simplify(25)
        disp.append({**f, "geometry": mapping(project(g, to_wgs))})
    (HERE / "aoi_display.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": disp}))

    # Focus shape for the web map: everything outside it is veiled, so the study region stands out.
    from shapely.ops import unary_union
    utm_parts = [project(shape(f["geometry"]), to_utm) for f in feats if f["properties"]["type"] != "rural"]
    core = unary_union(utm_parts).buffer(3000).buffer(-1500)
    focus = unary_union([core, rural.buffer(2500)]).simplify(150)
    (HERE.parent.parent / "web" / "public" / "data" / "focus.geojson").write_text(json.dumps(
        {"type": "Feature", "properties": {}, "geometry": mapping(project(focus, to_wgs))}))
    (HERE / "aoi.geojson").write_text(json.dumps(out))
    for f in feats:
        p = f["properties"]
        print(f"{p['id']:18s} {p['type']:9s} {p['areaKm2']:8.1f} km2")


if __name__ == "__main__":
    main()
