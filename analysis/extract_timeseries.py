"""Milestone 3: monthly mean + valid observation count per pollutant x area x month.

Also extracts built-up share per area per year (Dynamic World + GHSL) and ERA5-Land weather.
Writes CSVs to analysis/output/. Run: ../.venv/Scripts/python extract_timeseries.py [pollutant ...]
"""
import sys
import time

import ee
import pandas as pd

import config
import gee

POLLUTANTS = ["no2", "aod", "co"]


def _fc_rows(fc, cols):
    rows = []
    for f in fc.getInfo()["features"]:
        p = f["properties"]
        rows.append({c: p.get(c) for c in cols})
    return rows


def _retry(fn, tries=4):
    for i in range(tries):
        try:
            return fn()
        except ee.EEException as e:
            if i == tries - 1:
                raise
            print("   retry after:", str(e)[:120])
            time.sleep(10 * (i + 1))


def pollutant_series(pollutant):
    d = config.DATASETS[pollutant]
    fc_areas = gee.areas(pollutant)
    rows = []
    for year in config.YEARS:
        def month_fc(m):
            m = ee.Number(m)
            img = gee.monthly_composite(pollutant, year, m)
            return img.reduceRegions(collection=fc_areas, reducer=ee.Reducer.mean(),
                                     scale=d["scale"], tileScale=4).map(lambda f: f.set("month", m))
        fc = ee.FeatureCollection(ee.List.sequence(1, 12).map(month_fc)).flatten()
        got = _retry(lambda: _fc_rows(fc, ["id", "month", "value", "count"]))
        for r in got:
            r.update(pollutant=pollutant, date=f"{year}-{int(r.pop('month')):02d}")
        rows += got
        print(f"  {pollutant} {year}: {len(got)} rows")
    return rows


def builtup_rows():
    fc_areas = gee.areas("aod")  # polygons
    rows = []
    for year in config.YEARS:
        fc = gee.builtup_share(year).reduceRegions(collection=fc_areas, reducer=ee.Reducer.mean().setOutputs(["built"]),
                                                   scale=30, tileScale=8)
        for r in _retry(lambda: _fc_rows(fc, ["id", "built"])):
            rows.append({"source": "dynamic_world", "year": year, **r})
        print(f"  builtup DW {year}")
    for epoch in (2015, 2020, 2025):
        fc = gee.ghsl_built(epoch).reduceRegions(collection=fc_areas, reducer=ee.Reducer.mean().setOutputs(["built"]),
                                                 scale=100, tileScale=4)
        for r in _retry(lambda: _fc_rows(fc, ["id", "built"])):
            rows.append({"source": "ghsl", "year": epoch, **r})
        print(f"  builtup GHSL {epoch}")
    return rows


def weather_rows():
    fc_areas = gee.areas("no2")  # 10 km circles: ERA5-Land is ~11 km
    bands = config.WEATHER["bands"]
    col = (ee.ImageCollection(config.WEATHER["id"]).select(bands)
           .filterDate(f"{config.YEARS[0]}-01-01", f"{config.YEARS[-1] + 1}-01-01"))
    fc = col.map(lambda img: img.reduceRegions(collection=fc_areas, reducer=ee.Reducer.mean(), scale=11132)
                 .map(lambda f: f.set("date", img.date().format("YYYY-MM")))).flatten()
    rows = _retry(lambda: _fc_rows(fc, ["id", "date", *bands]))
    for r in rows:
        r["precip_mm"] = r.pop("total_precipitation_sum") * 1000
        r["u"] = r.pop("u_component_of_wind_10m")
        r["v"] = r.pop("v_component_of_wind_10m")
    print(f"  weather: {len(rows)} rows")
    return rows


def main():
    gee.init()
    config.OUTPUT_DIR.mkdir(exist_ok=True)
    targets = sys.argv[1:] or POLLUTANTS + ["builtup", "weather"]
    for t in targets:
        print("extracting", t)
        if t in POLLUTANTS:
            pd.DataFrame(pollutant_series(t)).to_csv(config.OUTPUT_DIR / f"timeseries_{t}.csv", index=False)
        elif t == "builtup":
            pd.DataFrame(builtup_rows()).to_csv(config.OUTPUT_DIR / "builtup.csv", index=False)
        elif t == "weather":
            pd.DataFrame(weather_rows()).to_csv(config.OUTPUT_DIR / "weather.csv", index=False)


if __name__ == "__main__":
    main()
