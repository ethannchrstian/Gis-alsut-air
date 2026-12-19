"""Milestones 3 & 5: turn the extracted CSVs into the web data contract + statistics.

Reads  analysis/output/{timeseries_*.csv, builtup.csv, weather.csv, raster_meta.json}
Writes web/public/data/{aoi.geojson, meta.json, timeseries.json, summary.json, weather.json}
       analysis/output/stats.json (everything FINDINGS.md quotes)
Run: ../.venv/Scripts/python build_web_data.py
"""
import json
import math
import shutil

import numpy as np
import pandas as pd
import pymannkendall as mk
from scipy import stats

import config

OUT = config.WEB_DATA_DIR
POLLUTANTS = ["no2", "aod", "co"]
TOWNSHIPS = ["alam_sutera", "bsd_city", "gading_serpong", "lippo_karawaci", "bintaro_jaya"]
FLAGGED = {str(y) for y in config.FLAGGED_YEARS}

POLLUTANT_INFO = {
    "no2": {"label": "Nitrogen dioxide", "short": "NO₂", "source": "Sentinel-5P TROPOMI",
            "decimals": 0,
            "description": "A gas from burning fuel: mostly traffic, industry and power plants. "
                           "Measured as the amount in the air column above the ground, not at street level."},
    "aod": {"label": "Aerosol optical depth", "short": "AOD", "source": "MODIS MAIAC (Terra + Aqua)",
            "decimals": 2,
            "description": "How much haze (fine particles, smoke, dust) dims sunlight passing through the air. "
                           "Related to PM2.5, but not the same thing."},
    "co": {"label": "Carbon monoxide", "short": "CO", "source": "Sentinel-5P TROPOMI",
           "decimals": 1,
           "description": "A gas from incomplete burning (vehicles, fires). Long-lived, so it reflects the "
                          "whole region more than any single place."},
}


def r(x, n=4):
    return None if x is None or (isinstance(x, float) and math.isnan(x)) else round(float(x), n)


def load_series():
    frames = []
    for p in POLLUTANTS:
        d = pd.read_csv(config.OUTPUT_DIR / f"timeseries_{p}.csv")
        d["pollutant"] = p
        d.loc[d["count"].fillna(0) < config.MIN_VALID_OBS[p], "value"] = np.nan
        frames.append(d)
    d = pd.concat(frames)
    d["year"] = d.date.str[:4]
    d["month"] = d.date.str[5:].astype(int)
    return d


def monthly_matrix(d, pollutant, area):
    s = d[(d.pollutant == pollutant) & (d.id == area)].set_index("date")["value"]
    return s.reindex([f"{y}-{m:02d}" for y in config.YEARS for m in range(1, 13)])


def anomalies(s):
    """Deseasonalize: subtract each calendar month's mean (2020 excluded from the climatology)."""
    idx = pd.Index(s.index)
    month = idx.str[5:]
    clim = s[~idx.str[:4].isin(FLAGGED)].groupby(month[~idx.str[:4].isin(FLAGGED)]).mean()
    return s - month.map(clim).values


def trend(s):
    x = s.copy()
    x[pd.Index(x.index).str[:4].isin(FLAGGED)] = np.nan
    res = mk.seasonal_test(x.values, period=12)
    return {"senSlopePerYear": res.slope, "trendPValue": res.p,
            "trend": {"increasing": "increasing", "decreasing": "decreasing"}.get(res.trend, "no significant trend")}


def rain_adjusted_trend(s, rain):
    """OLS on deseasonalized monthly values: anomaly = a + b*rain_anomaly + c*years.
    c is the long-term change per year after removing the rainfall effect (2020 excluded)."""
    y = anomalies(s)
    x_rain = anomalies(rain.reindex(s.index))
    idx = pd.Index(s.index)
    t = (idx.str[:4].astype(int) - config.YEARS[0]) + (idx.str[5:].astype(int) - 1) / 12
    ok = (y.notna() & x_rain.notna() & ~idx.str[:4].isin(FLAGGED)).values
    X = np.column_stack([np.ones(ok.sum()), x_rain.values[ok], t[ok]])
    beta, *_ = np.linalg.lstsq(X, y.values[ok], rcond=None)
    resid = y.values[ok] - X @ beta
    dof = ok.sum() - X.shape[1]
    cov = (resid @ resid / dof) * np.linalg.inv(X.T @ X)
    se = np.sqrt(np.diag(cov))
    pvals = 2 * stats.t.sf(np.abs(beta / se), dof)
    return {"rainAdjustedSlopePerYear": beta[2], "rainAdjustedPValue": pvals[2],
            "rainEffectPer100mm": beta[1] * 100, "rainEffectPValue": pvals[1]}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    d = load_series()
    built = pd.read_csv(config.OUTPUT_DIR / "builtup.csv")
    weather = pd.read_csv(config.OUTPUT_DIR / "weather.csv")
    rmeta = json.loads((config.OUTPUT_DIR / "raster_meta.json").read_text())
    feats = json.loads(config.AOI_FILE.read_text(encoding="utf-8"))["features"]
    areas = [f["properties"]["id"] for f in feats if f["properties"]["id"] != "alam_sutera_10km"]

    def dw(area, year):
        return built[(built.source == "dynamic_world") & (built.id == area) & (built.year == year)].built.iloc[0]

    def ghsl(area, year):
        return built[(built.source == "ghsl") & (built.id == area) & (built.year == year)].built.iloc[0]

    # ---------------------------------------------------------------- timeseries.json
    ts = {}
    for p in POLLUTANTS:
        ts[p] = {}
        for a in areas:
            sub = d[(d.pollutant == p) & (d.id == a)].sort_values("date")
            ts[p][a] = [{"date": row.date, "mean": r(row.value, 4), "validObs": r(row["count"], 1)}
                        for _, row in sub.iterrows()]
    (OUT / "timeseries.json").write_text(json.dumps(ts))

    # ---------------------------------------------------------------- summary.json + stats
    summary, extra = {}, {}
    y0, y1 = str(config.YEARS[0]), str(config.YEARS[-1])
    for p in POLLUTANTS:
        summary[p] = {}
        jak_anom = anomalies(monthly_matrix(d, p, "jakarta"))
        for a in areas:
            s = monthly_matrix(d, p, a)
            annual = s.groupby(pd.Index(s.index).str[:4]).mean()
            clim = s.groupby(pd.Index(s.index).str[5:]).mean()
            jak_annual = monthly_matrix(d, p, "jakarta").groupby(lambda i: i[:4]).mean()
            anom = anomalies(s)
            ok = anom.notna() & jak_anom.notna()
            corr = stats.pearsonr(anom[ok], jak_anom[ok])[0] if a != "jakarta" else 1.0
            entry = {
                "changePct": 100 * (annual[y1] - annual[y0]) / annual[y0],
                **trend(s),
                "peakMonth": clim.idxmax(),
                "lowMonth": clim.idxmin(),
                "builtupChangePct": 100 * (dw(a, int(y1)) - dw(a, int(y0))),
                "builtup": {y0: dw(a, int(y0)), y1: dw(a, int(y1))},
                "annual": {y: annual[y] for y in annual.index},
                "seasonal": {m: clim[m] for m in clim.index},
                "vsJakartaPct": {y: 100 * annual[y] / jak_annual[y] for y in annual.index},
                "corrWithJakarta": corr,
                "validMonths": int(s.notna().sum()),
                **rain_adjusted_trend(s, weather[weather.id == a].set_index("date").precip_mm),
            }
            summary[p][a] = {k: ({kk: r(vv) for kk, vv in v.items()} if isinstance(v, dict)
                                 else r(v) if isinstance(v, float) else v) for k, v in entry.items()}

        # Does more new built-up land go with a worse trend? One dot per township.
        xs = [summary[p][t]["builtupChangePct"] for t in TOWNSHIPS]
        ys = [summary[p][t]["senSlopePerYear"] for t in TOWNSHIPS]
        pr = stats.pearsonr(xs, ys)
        summary.setdefault("crossTownship", {})[p] = {
            "pearsonR": r(pr[0]), "pValue": r(pr[1]), "n": len(xs),
            "points": [{"id": t, "builtupChangePct": r(x), "senSlopePerYear": r(y)}
                       for t, x, y in zip(TOWNSHIPS, xs, ys)]}

        # Is Alam Sutera improving faster or slower than Jakarta? Trend of the ratio.
        ratio = monthly_matrix(d, p, "alam_sutera") / monthly_matrix(d, p, "jakarta")
        rt = trend(ratio)
        extra[f"{p}_alam_sutera_to_jakarta_ratio_trend"] = {k: r(v) if isinstance(v, float) else v for k, v in rt.items()}

    # Weather check: is the year-to-year pattern explained by rainfall?
    w = weather.copy()
    w["year"] = w.date.str[:4]
    rain = w[w.id == "alam_sutera"].groupby("year").precip_mm.sum()
    wx = {"annualRainMm": {y: r(v, 0) for y, v in rain.items()}}
    for p in POLLUTANTS:
        ann = pd.Series(summary[p]["alam_sutera"]["annual"])
        keep = [y for y in ann.index if y not in FLAGGED]
        c = stats.pearsonr(rain[keep], ann[keep])
        wx[f"{p}_vs_rain"] = {"pearsonR": r(c[0]), "pValue": r(c[1]), "n": len(keep)}
        # Monthly: anomalies of pollutant vs anomalies of rain
        s = anomalies(monthly_matrix(d, p, "alam_sutera"))
        rs = anomalies(w[w.id == "alam_sutera"].set_index("date").precip_mm.reindex(s.index))
        ok = s.notna() & rs.notna() & ~pd.Index(s.index).str[:4].isin(FLAGGED)
        c = stats.pearsonr(s[ok], rs[ok])
        wx[f"{p}_anomaly_vs_rain_anomaly"] = {"pearsonR": r(c[0]), "pValue": r(c[1]), "n": int(ok.sum())}
    summary["weather"] = wx

    (OUT / "summary.json").write_text(json.dumps(summary, indent=1))

    # ---------------------------------------------------------------- weather.json
    wjson = {}
    for a in ["alam_sutera", "jakarta", "rural_lebak"]:
        sub = w[w.id == a].sort_values("date")
        wjson[a] = [{"date": row.date, "precipMm": r(row.precip_mm, 1), "u": r(row.u, 3), "v": r(row.v, 3)}
                    for _, row in sub.iterrows()]
    (OUT / "weather.json").write_text(json.dumps(wjson))

    # ---------------------------------------------------------------- meta.json
    meta = {
        "years": config.YEARS,
        "flaggedYears": {str(k): v for k, v in config.FLAGGED_YEARS.items()},
        "bounds": rmeta["bounds"],
        "diffPairs": [list(p) for p in config.DIFF_PAIRS],
        "builtup": {**rmeta["builtup"], "source": "Google Dynamic World V1"},
        "pollutants": [{
            "id": p, **POLLUTANT_INFO[p], "unit": config.DATASETS[p]["unit"],
            "min": rmeta[p]["min"], "max": rmeta[p]["max"], "colormap": rmeta[p]["colormap"],
            "diffLimit": rmeta[p]["diffLimit"], "diffColormap": rmeta[p]["diffColormap"],
            "minValidObs": config.MIN_VALID_OBS[p],
        } for p in POLLUTANTS if p in rmeta],
        "ghsl": {a: {str(y): r(ghsl(a, y)) for y in (2015, 2020, 2025)} for a in areas},
        "generated": pd.Timestamp.now().strftime("%Y-%m-%d"),
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    shutil.copy(config.AOI_DIR / "aoi_display.geojson", OUT / "aoi.geojson")  # cleaned outlines for display

    (config.OUTPUT_DIR / "stats.json").write_text(json.dumps({"summary": summary, **extra}, indent=1))
    print("wrote", sorted(x.name for x in OUT.iterdir()))


if __name__ == "__main__":
    main()
