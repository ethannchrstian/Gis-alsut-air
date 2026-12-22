"""Optional spatial analyses, kept separate from the core pipeline so they can be removed in one go.

1. Per-pixel trend: for every satellite pixel, deseasonalised monthly anomalies 2019-2025 ->
   Sen's slope (robust trend) + Mann-Kendall test (is it real?). Mapped as % per year;
   pixels without a significant trend (p >= 0.05) are drawn faded.
2. Hotspots: Getis-Ord Gi* on that trend surface. Finds clusters of pixels that improve
   (cold spots) or worsen (hot spots) together more than chance would give.
3. Wind: every day's satellite value per area, paired with ERA5-Land 10 m wind at the
   Sentinel-5P overpass (~13:30 local = 06 UTC). Shows which wind directions bring dirtier air,
   after removing the seasonal cycle (the monsoon flips the wind every half year).

Writes web/public/data/extras/{trend_*.png, hotspot_*.png, extras.json}.
Cache: analysis/output/daily_*.csv (delete to re-extract).
Run: ../.venv/Scripts/python spatial_extras.py [trend] [wind]
"""
import json
import math
import sys
import time

import ee
import numpy as np
import pandas as pd
import requests

import config
import gee
from export_rasters import palette

OUT = config.WEB_DATA_DIR / "extras"
TREND_POLLUTANTS = ["no2", "co", "aod"]
WIND_POLLUTANTS = ["no2", "co"]  # daily MAIAC AOD is too gappy for a per-day analysis
MIN_MONTHS = 30          # a pixel needs at least this many valid months to get a trend
SIG_P = 0.05
GI_RADIUS = 2            # pixels; a 5 x 5 neighbourhood (about 5.5 km for Sentinel-5P)
GI_BINS = [1.645, 1.96, 2.576]  # 90 / 95 / 99 % confidence
HOT = ["#f4a582", "#d6604d", "#b2182b"]    # worsening clusters
COLD = ["#92c5de", "#4393c3", "#2166ac"]   # improving clusters
SECTORS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
OVERPASS_UTC = 6
CALM = 1.5  # m/s


def retry(fn, tries=5):
    for i in range(tries):
        try:
            return fn()
        except (ee.EEException, requests.RequestException) as e:
            if i == tries - 1:
                raise
            print("   retry after:", str(e)[:140])
            time.sleep(10 * (i + 1))


def save_png(img, path):
    if path.exists() and "--force" not in sys.argv:
        print("   kept", path.name)
        return

    def get():
        url = img.getThumbURL({"region": gee.region(), "dimensions": 1200, "crs": "EPSG:3857", "format": "png"})
        r = requests.get(url, timeout=600)
        r.raise_for_status()
        return r.content
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(retry(get))
    print("   wrote", path.relative_to(config.WEB_DATA_DIR))


# --------------------------------------------------------------------------- per-pixel trend

def pixel_trend(pid):
    """Bands: pct (Sen's slope as % of the pixel's mean per year), p (Mann-Kendall), n (valid months)."""
    proj = gee.native_projection(pid).atScale(config.DATASETS[pid]["scale"])
    min_obs = config.MIN_VALID_OBS[pid]
    months = []
    # 2020 is left out, as in the area trends: pandemic restrictions make it unrepresentative.
    for y in [y for y in config.YEARS if y not in config.FLAGGED_YEARS]:
        for m in range(1, 13):
            c = gee.monthly_composite(pid, y, m)
            v = c.select("value").updateMask(c.select("count").gte(min_obs))
            months.append((y, m, v))
    clim = {m: ee.ImageCollection([v for (_, mm, v) in months if mm == m]).mean() for m in range(1, 13)}
    t0 = config.YEARS[0]
    stack = ee.ImageCollection([
        ee.Image.constant((y - t0) + (m - 0.5) / 12).toFloat().rename("t")
        .addBands(v.subtract(clim[m]).rename("anom")).updateMask(v.mask())
        for (y, m, v) in months
    ])
    level = ee.ImageCollection([v for (_, _, v) in months]).mean()
    slope = stack.select(["t", "anom"]).reduce(ee.Reducer.sensSlope()).select("slope")
    tau = stack.select(["t", "anom"]).reduce(ee.Reducer.kendallsCorrelation(2)).select("tau")
    n = stack.select("anom").count()
    # Normal approximation to Kendall's tau (no ties): z = 3 tau sqrt(n(n-1)) / sqrt(2(2n+5)).
    z = tau.multiply(3).multiply(n.multiply(n.subtract(1)).sqrt()).divide(n.multiply(2).add(5).multiply(2).sqrt())
    p = z.abs().divide(math.sqrt(2)).erfc()
    pct = slope.divide(level).multiply(100)
    out = pct.rename("pct").addBands(p.rename("p")).addBands(n.rename("n")).updateMask(n.gte(MIN_MONTHS))
    return out.reproject(proj)


def getis_ord(x):
    """Gi* z-score with binary weights over a square neighbourhood (self included)."""
    proj = x.projection()
    k = ee.Kernel.square(GI_RADIUS, "pixels")
    stats = x.reduceRegion(ee.Reducer.mean().combine(ee.Reducer.stdDev(), "", True).combine(ee.Reducer.count(), "", True),
                           gee.region(), proj.nominalScale(), maxPixels=1e9)
    band = x.bandNames().get(0)
    mean = ee.Number(stats.get(ee.String(band).cat("_mean")))
    sd = ee.Number(stats.get(ee.String(band).cat("_stdDev")))
    n = ee.Number(stats.get(ee.String(band).cat("_count")))
    w = x.mask().gt(0).unmask(0).reduceNeighborhood(ee.Reducer.sum(), k).reproject(proj)
    lx = x.unmask(0).reduceNeighborhood(ee.Reducer.sum(), k).reproject(proj)
    denom = w.multiply(n).subtract(w.pow(2)).divide(n.subtract(1)).sqrt().multiply(sd)
    return lx.subtract(w.multiply(mean)).divide(denom).updateMask(x.mask()).rename("gi")


def gi_class(gi):
    """-3..3: cold spot (improving cluster) at 99/95/90 %, 0 none, hot spot (worsening) at 90/95/99 %."""
    c = ee.Image(0)
    for i, b in enumerate(GI_BINS, start=1):
        c = c.where(gi.gte(b), i).where(gi.lte(-b), -i)
    return c.updateMask(gi.mask()).rename("cls")


def run_trend(extras, save, only=None):
    tr = extras.setdefault("trend", {})
    area_stats = extras.setdefault("trendAreas", {})
    for pid in only or TREND_POLLUTANTS:
        print(f"trend {pid}")
        img = pixel_trend(pid)
        pct = img.select("pct")
        lim = retry(lambda: pct.abs().reduceRegion(ee.Reducer.percentile([98]), gee.region(),
                                                   config.DATASETS[pid]["scale"], maxPixels=1e9).getInfo())
        lim = float(next(iter(lim.values())))
        lim = max(1.0, round(lim * 2) / 2)  # nice half-percent steps
        pal = palette("RdBu_r", n=11)
        # Faded where the trend is not significant: alpha 1 vs 0.33.
        # Smooth before colouring (resampling an already-coloured image has no effect).
        alpha = img.select("p").lt(SIG_P).multiply(0.67).add(0.33).resample("bilinear")
        vis = pct.resample("bilinear").visualize(min=-lim, max=lim, palette=pal).updateMask(alpha)
        save_png(vis, OUT / f"trend_{pid}.png")

        gi = getis_ord(pct)
        cls = gi_class(gi)
        hv = cls.updateMask(cls.neq(0)).visualize(min=-3, max=3, palette=COLD[::-1] + ["#ffffff"] + HOT)
        save_png(hv, OUT / f"hotspot_{pid}.png")

        # Per-area shares: how much of each area shows a significant fall / rise, and sits in a cluster.
        sig_down = img.select("p").lt(SIG_P).And(pct.lt(0)).rename("sigDown")
        sig_up = img.select("p").lt(SIG_P).And(pct.gt(0)).rename("sigUp")
        cold = cls.lt(0).rename("cold")
        hot = cls.gt(0).rename("hot")
        both = pct.addBands([sig_down, sig_up, cold, hot]).updateMask(pct.mask())
        fc = both.reduceRegions(gee.areas(pid), ee.Reducer.mean(), config.DATASETS[pid]["scale"] / 4, tileScale=4)
        rows = retry(lambda: fc.getInfo())["features"]
        area_stats[pid] = {f["properties"]["id"]: {k: round(f["properties"][k], 4) for k in ("pct", "sigDown", "sigUp", "cold", "hot")
                                                   if f["properties"].get(k) is not None}
                           for f in rows}
        tr[pid] = {"limit": lim, "colormap": pal, "sigP": SIG_P, "minMonths": MIN_MONTHS}
        print("   ", area_stats[pid].get("alam_sutera"))
        extras["hotspot"] = {"hot": HOT, "cold": COLD, "bins": GI_BINS, "radiusPixels": GI_RADIUS}
        save()


# --------------------------------------------------------------------------------- wind

def month_rows(pid, year, month):
    """One row per area per day of a month. The month's days are stacked as bands of a single
    image, so Earth Engine runs one aggregation per month instead of one per day."""
    d = config.DATASETS[pid]
    col = gee.collection(pid).select("value")
    era = ee.ImageCollection("ECMWF/ERA5_LAND/HOURLY").select(["u_component_of_wind_10m", "v_component_of_wind_10m"], ["u", "v"])
    days = pd.date_range(f"{year}-{month:02d}-01", periods=pd.Timestamp(year, month, 1).days_in_month, freq="D")
    empty = ee.Image.constant(0).toFloat().updateMask(0).rename("value")
    bands = []
    for day in days:
        t0 = ee.Date(day.strftime("%Y-%m-%d"))
        c = col.filterDate(t0, t0.advance(1, "day"))
        v = ee.Image(ee.Algorithms.If(c.size().gt(0), c.mean(), empty)).rename("value")
        hour = t0.advance(OVERPASS_UTC, "hour")
        wind = ee.Image(era.filterDate(hour, hour.advance(1, "hour")).first()).resample("bilinear")
        tag = day.strftime("%d")
        bands.append(v.addBands(v.mask().gt(0).unmask(0).rename("valid")).addBands(wind)
                     .rename([f"value_{tag}", f"valid_{tag}", f"u_{tag}", f"v_{tag}"]))
    stack = ee.Image.cat(bands)
    fc = stack.reduceRegions(gee.areas(pid), ee.Reducer.mean(), d["scale"], tileScale=4)
    feats = retry(lambda: fc.getInfo())["features"]
    rows = []
    for f in feats:
        p = f["properties"]
        for day in days:
            tag = day.strftime("%d")
            rows.append({"id": p["id"], "date": day.strftime("%Y-%m-%d"), "value": p.get(f"value_{tag}"),
                         "valid": p.get(f"valid_{tag}"), "u": p.get(f"u_{tag}"), "v": p.get(f"v_{tag}")})
    return rows


def daily_table(pid):
    path = config.OUTPUT_DIR / f"daily_{pid}.csv"
    if path.exists():
        return pd.read_csv(path)
    rows = []
    for y in config.YEARS:
        got = [r for m in range(1, 13) for r in month_rows(pid, y, m)]
        print(f"  daily {pid} {y}: {len(got)} rows, {sum(r['value'] is not None for r in got)} with data")
        rows += got
    df = pd.DataFrame(rows)
    df.to_csv(path, index=False)
    return df


def bearing(a, b):
    """Compass bearing in degrees from point a to point b (lon, lat)."""
    lon1, lat1, lon2, lat2 = map(math.radians, (*a, *b))
    x = math.sin(lon2 - lon1) * math.cos(lat2)
    y = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(lon2 - lon1)
    return (math.degrees(math.atan2(x, y)) + 360) % 360


def centroid(geom):
    pts = np.array([c for ring in (geom["coordinates"] if geom["type"] == "Polygon" else [r for poly in geom["coordinates"] for r in poly])
                    for c in ring])
    return float(pts[:, 0].mean()), float(pts[:, 1].mean())


def run_wind(extras):
    wind = extras.setdefault("wind", {})
    for pid in WIND_POLLUTANTS:
        df = daily_table(pid)
        df = df[(df.valid >= 0.5) & df.value.notna() & df.u.notna()].copy()
        df["date"] = pd.to_datetime(df.date)
        df["month"] = df.date.dt.month
        # Seasonal baseline per area and calendar month, so the monsoon flip doesn't masquerade as a wind effect.
        base = df.groupby(["id", "month"]).value.transform("mean")
        df["anom"] = (df.value / base - 1) * 100
        df["speed"] = np.hypot(df.u, df.v)
        df["from"] = (np.degrees(np.arctan2(-df.u, -df.v)) + 360) % 360
        df["sector"] = ((df["from"] + 22.5) // 45 % 8).astype(int)
        out = {}
        for area, g in df.groupby("id"):
            moving = g[g.speed >= CALM]
            sectors = []
            for i, name in enumerate(SECTORS):
                s = moving[moving.sector == i]
                se = s.anom.std(ddof=1) / math.sqrt(len(s)) if len(s) > 2 else None
                sectors.append({"dir": name, "days": int(len(s)), "share": round(len(s) / len(g) * 100, 1),
                                "anomPct": round(float(s.anom.mean()), 1) if len(s) else None,
                                "ci": round(1.96 * se, 1) if se else None,
                                "dry": int((s.month.between(5, 10)).sum())})
            calm = g[g.speed < CALM]
            speeds = []
            for lo, hi, label in [(0, CALM, "Calm (<1.5 m/s)"), (CALM, 3, "Light (1.5–3)"), (3, 99, "Breezy (>3)")]:
                s = g[(g.speed >= lo) & (g.speed < hi)]
                se = s.anom.std(ddof=1) / math.sqrt(len(s)) if len(s) > 2 else None
                speeds.append({"label": label, "days": int(len(s)), "anomPct": round(float(s.anom.mean()), 1) if len(s) else None,
                               "ci": round(1.96 * se, 1) if se else None})
            out[area] = {"days": int(len(g)), "calmDays": int(len(calm)), "sectors": sectors, "speeds": speeds}
        wind[pid] = out
        a = out.get("alam_sutera")
        if a:
            print(f"  {pid} alam_sutera:", [(s["dir"], s["days"], s["anomPct"]) for s in a["sectors"]])

    feats = {f["properties"]["id"]: f for f in gee.aoi_features()}
    jk = centroid(feats["jakarta"]["geometry"])
    extras["jakartaBearing"] = {k: round(bearing(centroid(f["geometry"]), jk)) for k, f in feats.items() if k != "jakarta"}
    extras["windMeta"] = {"overpassUtc": OVERPASS_UTC, "calm": CALM, "source": "ECMWF/ERA5_LAND/HOURLY 10 m wind",
                          "minValid": 0.5}


def main():
    gee.init()
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "extras.json"
    extras = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    def save():
        path.write_text(json.dumps(extras, indent=1), encoding="utf-8")
        print("   saved", path.name)

    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    jobs = [a for a in args if a in ("trend", "wind")] or ["trend", "wind"]
    only = [a for a in args if a in TREND_POLLUTANTS] or None
    if "trend" in jobs:
        run_trend(extras, save, only)
    if "wind" in jobs:
        run_wind(extras)
        save()


if __name__ == "__main__":
    main()
