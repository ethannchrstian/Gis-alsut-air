"""Milestone 1 check: draw every AOI on a Sentinel-2 background (PNG) and an interactive geemap map (HTML)."""
import io, json, sys
from pathlib import Path
import ee, requests, matplotlib.pyplot as plt
from PIL import Image
from shapely.geometry import shape
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config

ee.Initialize(project=config.EE_PROJECT)
fc = json.loads(config.AOI_FILE.read_text())
geoms = {f["properties"]["id"]: (f["properties"], shape(f["geometry"])) for f in fc["features"]}
COL = {"study": "#ff3b30", "township": "#ffd60a", "urban": "#64d2ff", "rural": "#30d158"}

# Overlap check between townships
ids = [k for k, (p, _) in geoms.items() if p["type"] in ("study", "township") and "buffer" not in p]
for i, a in enumerate(ids):
    for b in ids[i + 1:]:
        inter = geoms[a][1].intersection(geoms[b][1]).area
        if inter > 0:
            print(f"overlap {a} / {b}: {inter / geoms[a][1].area:.1%} of {a}")

def s2_background(bounds):
    w, s, e, n = bounds
    region = ee.Geometry.Rectangle([w, s, e, n])
    img = (ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED").filterBounds(region)
           .filterDate("2024-06-01", "2024-10-01").filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 30))
           .median().visualize(bands=["B4", "B3", "B2"], min=0, max=2500))
    url = img.getThumbURL({"region": region, "dimensions": 1400, "format": "png"})
    return Image.open(io.BytesIO(requests.get(url, timeout=300).content))

def draw(ax, keys, bounds):
    ax.imshow(s2_background(bounds), extent=[bounds[0], bounds[2], bounds[1], bounds[3]])
    for k in keys:
        p, g = geoms[k]
        for part in getattr(g, "geoms", [g]):
            x, y = part.exterior.xy
            ax.plot(x, y, color=COL[p["type"]], lw=2.2 if p["type"] == "study" else 1.4,
                    ls="--" if "buffer" in p else "-")
        if "buffer" not in p:
            c = g.representative_point()
            ax.annotate(p["name"], (c.x, c.y), color="white", fontsize=8, ha="center",
                        bbox=dict(fc="black", alpha=.55, lw=0, pad=1.5))
    ax.set_xlim(bounds[0], bounds[2]); ax.set_ylim(bounds[1], bounds[3])

fig, axes = plt.subplots(1, 2, figsize=(18, 9))
draw(axes[0], list(geoms), (105.95, -6.95, 107.05, -5.95)); axes[0].set_title("All areas")
draw(axes[1], ids + ["alam_sutera_10km"], (106.55, -6.36, 106.78, -6.19)); axes[1].set_title("Townships (zoom)")
plt.tight_layout(); out = config.OUTPUT_DIR / "aoi_check.png"; plt.savefig(out, dpi=90); print("saved", out)

import folium
m = folium.Map(location=[-6.4, 106.5], zoom_start=10, tiles=None)
folium.TileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
                 attr="Esri World Imagery", name="Satellite").add_to(m)
folium.GeoJson(fc, name="AOIs",
               style_function=lambda f: {"color": COL[f["properties"]["type"]], "weight": 2, "fillOpacity": 0.05,
                                         "dashArray": "6" if "buffer" in f["properties"] else None},
               tooltip=folium.GeoJsonTooltip(["name", "type", "areaKm2"])).add_to(m)
folium.LayerControl().add_to(m)
m.save(str(config.OUTPUT_DIR / "aoi_check.html")); print("saved aoi_check.html")
