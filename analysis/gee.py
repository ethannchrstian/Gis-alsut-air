"""Shared Earth Engine helpers: dataset loading, quality masks, monthly composites, AOI geometries."""
import json

import ee

import config

_initialized = False


def init():
    global _initialized
    if not _initialized:
        ee.Initialize(project=config.EE_PROJECT)
        _initialized = True


# ---------------------------------------------------------------- collections

def _maiac_qa_mask(img):
    """MCD19A2 AOD_QA: bits 0-2 cloud mask (001 = clear), bits 8-11 AOD quality (0000 = best)."""
    qa = img.select("AOD_QA")
    clear = qa.bitwiseAnd(0b111).eq(1)
    best = qa.rightShift(8).bitwiseAnd(0b1111).eq(0)
    return img.updateMask(clear.And(best))


def collection(pollutant):
    """Daily/orbit-level images of one pollutant in display units, quality-filtered.

    Sentinel-5P OFFL L3 in Earth Engine is already filtered by the harpconvert step
    (NO2: qa_value >= 0.75, CO: qa_value >= 0.5), so no extra mask is applied.
    """
    d = config.DATASETS[pollutant]
    col = ee.ImageCollection(d["id"]).filterBounds(region())
    if pollutant == "aod":
        col = col.map(_maiac_qa_mask)
    band, factor = d["band"], d["to_display"]
    return col.map(lambda i: i.select([band], ["value"]).multiply(factor)
                   .copyProperties(i, ["system:time_start"]))


def monthly_composite(pollutant, year, month):
    """Mean image (band 'value') plus a per-pixel valid observation count (band 'count')."""
    start = ee.Date.fromYMD(year, month, 1)
    col = collection(pollutant).filterDate(start, start.advance(1, "month"))
    return composite(col).set({"year": year, "month": month, "system:time_start": start.millis()})


def composite(col):
    mean = col.select("value").mean().rename("value")
    count = col.select("value").count().rename("count")
    return mean.addBands(count)


def native_projection(pollutant):
    d = config.DATASETS[pollutant]
    return ee.Image(ee.ImageCollection(d["id"]).first()).select(d["band"]).projection()


def annual_mean(pollutant, year):
    """Annual mean, tagged with the sensor's native projection so resampling works at the right scale
    (a composite otherwise defaults to 1-degree pixels)."""
    start = ee.Date.fromYMD(year, 1, 1)
    return (collection(pollutant).filterDate(start, start.advance(1, "year")).select("value").mean()
            .setDefaultProjection(native_projection(pollutant)))


def builtup_share(year):
    """Dynamic World: fraction of the year's valid observations labelled 'built' (class 6)."""
    dw = (ee.ImageCollection(config.BUILTUP["dynamic_world"]).filterBounds(region())
          .filterDate(f"{year}-01-01", f"{year + 1}-01-01").select("label"))
    return dw.map(lambda i: i.eq(6)).mean().rename("built")


def builtup_mask(year, threshold=0.5):
    return builtup_share(year).gt(threshold).rename("built")


def ghsl_built(epoch):
    """GHSL built-up surface (m² per 100 m cell) as a fraction 0-1."""
    img = ee.ImageCollection(config.BUILTUP["ghsl"]).filter(ee.Filter.eq("system:index", str(epoch))).first()
    return ee.Image(img).select("built_surface").divide(10000).rename("built")


# ----------------------------------------------------------------------- areas

def aoi_features():
    return json.loads(config.AOI_FILE.read_text(encoding="utf-8"))["features"]


def areas(pollutant):
    """FeatureCollection of the comparison areas for one pollutant.

    Sentinel-5P pixels (~5.5 x 3.5 km) are bigger than the townships, so for NO2/CO
    every township uses a 10 km circle around its centroid. AOD (1 km) uses the polygons.
    The separate 'alam_sutera_10km' feature is only kept for the coarse pollutants.
    """
    coarse = pollutant in ("no2", "co")
    feats = []
    for f in aoi_features():
        p = f["properties"]
        if p["id"] == "alam_sutera_10km":
            continue
        geom = ee.Geometry(f["geometry"])
        if coarse and p["type"] in ("study", "township"):
            geom = geom.centroid(10).buffer(config.TOWNSHIP_BUFFER_M)
        feats.append(ee.Feature(geom, {"id": p["id"]}))
    return ee.FeatureCollection(feats)


def region():
    w, s, e, n = config.MAP_BOUNDS
    return ee.Geometry.Rectangle([w, s, e, n], None, False)
