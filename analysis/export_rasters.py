"""Milestone 4: annual mean, difference and built-up PNGs with fixed color scales.

Every pollutant uses ONE min/max (2nd-98th percentile across all years combined) so that
identical colors mean identical values in every year. PNGs are rendered by Earth Engine in
EPSG:3857 over config.MAP_BOUNDS, so they line up exactly with a MapLibre image source.

Writes web/public/data/{rasters,landuse}/ and analysis/output/raster_meta.json.
Run: ../.venv/Scripts/python export_rasters.py [pollutant ...]
"""
import json
import sys

import ee
import matplotlib
import requests

import config
import gee

DIMENSION = 1200  # px along the longer side
COLORMAPS = {  # perceptually ordered, colour-blind safe, light-background friendly
    "no2": "magma_r",
    "aod": "cividis_r",
    "co": "YlOrBr",
    "diff": "RdBu_r",
}
POLLUTANTS = ["no2", "aod", "co"]


def palette(name, n=9, lo=0.0, hi=1.0):
    cmap = matplotlib.colormaps[name]
    return [matplotlib.colors.to_hex(cmap(lo + (hi - lo) * i / (n - 1))) for i in range(n)]


def smooth(img):
    # Continuous fields: bilinear resampling avoids blocky 1 km / 5 km cells on screen.
    return img.resample("bilinear")


def save_thumb(img, vis, path):
    url = img.visualize(**vis).getThumbURL({
        "region": gee.region(), "dimensions": DIMENSION, "crs": "EPSG:3857", "format": "png"})
    r = requests.get(url, timeout=600)
    r.raise_for_status()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(r.content)
    print("   wrote", path.relative_to(config.WEB_DATA_DIR))


def percentiles(img, scale, p=(2, 98)):
    d = img.reduceRegion(ee.Reducer.percentile(list(p)), gee.region(), scale, maxPixels=1e10,
                         bestEffort=True).getInfo()
    return [d[k] for k in sorted(d)]


def export_pollutant(pid, meta):
    d = config.DATASETS[pid]
    annual = {y: gee.annual_mean(pid, y) for y in config.YEARS}
    lows, highs = zip(*(percentiles(annual[y], d["scale"]) for y in config.YEARS))
    vmin, vmax = min(lows), max(highs)
    cmap = palette(COLORMAPS[pid], lo=0.0, hi=0.92 if pid == "no2" else 1.0)
    print(f"{pid}: fixed scale {vmin:.3f} – {vmax:.3f}")
    for y in config.YEARS:
        if (config.WEB_DATA_DIR / "rasters" / pid / f"{y}.png").exists() and "--force" not in sys.argv:
            continue
        save_thumb(smooth(annual[y]), {"min": vmin, "max": vmax, "palette": cmap},
                   config.WEB_DATA_DIR / "rasters" / pid / f"{y}.png")

    # Difference maps share one symmetric limit per pollutant.
    diffs = {(a, b): annual[b].subtract(annual[a]) for a, b in config.DIFF_PAIRS}
    first = diffs[config.DIFF_PAIRS[0]].abs()
    dlim = percentiles(first, d["scale"], (98,))[0]
    dpal = palette(COLORMAPS["diff"], n=11)
    for (a, b), img in diffs.items():
        out = config.WEB_DATA_DIR / "rasters" / pid / f"diff_{a}_{b}.png"
        if out.exists() and "--force" not in sys.argv:
            continue
        save_thumb(smooth(img), {"min": -dlim, "max": dlim, "palette": dpal},
                   config.WEB_DATA_DIR / "rasters" / pid / f"diff_{a}_{b}.png")
    meta[pid] = {"min": round(vmin, 4), "max": round(vmax, 4), "colormap": cmap,
                 "diffLimit": round(dlim, 4), "diffColormap": dpal}


def export_builtup(meta):
    color = "#3d3a36"
    for y in config.BUILTUP_YEARS:
        img = gee.builtup_mask(y).selfMask()
        save_thumb(img, {"min": 0, "max": 1, "palette": [color]},
                   config.WEB_DATA_DIR / "landuse" / f"builtup_{y}.png")
    # New built-up land between the first and last year, highlighted on its own.
    a, b = config.BUILTUP_YEARS[0], config.BUILTUP_YEARS[-1]
    new = gee.builtup_mask(b).And(gee.builtup_mask(a).Not()).selfMask()
    save_thumb(new, {"min": 0, "max": 1, "palette": ["#e4572e"]},
               config.WEB_DATA_DIR / "landuse" / f"builtup_new_{a}_{b}.png")
    meta["builtup"] = {"color": color, "newColor": "#e4572e", "years": config.BUILTUP_YEARS}


def main():
    gee.init()
    path = config.OUTPUT_DIR / "raster_meta.json"
    meta = json.loads(path.read_text()) if path.exists() else {}
    targets = [a for a in sys.argv[1:] if not a.startswith('--')] or POLLUTANTS + ["builtup"]
    for t in targets:
        export_builtup(meta) if t == "builtup" else export_pollutant(t, meta)
        meta["bounds"] = [[config.MAP_BOUNDS[0], config.MAP_BOUNDS[1]],
                          [config.MAP_BOUNDS[2], config.MAP_BOUNDS[3]]]
        path.write_text(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
