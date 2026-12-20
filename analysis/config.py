"""Single source of truth for analysis settings."""
from pathlib import Path

# Google Cloud project with Earth Engine enabled (registered for noncommercial use).
EE_PROJECT = "sm-auto-479916"

YEARS = list(range(2019, 2026))
FLAGGED_YEARS = {2020: "reduced_activity"}
# Months whose area-mean per-pixel valid observation count is below this become null.
# AOD is lower: MAIAC clear-sky retrievals are rare in rainy months.
MIN_VALID_OBS = {"no2": 3, "co": 3, "aod": 2}

ROOT = Path(__file__).resolve().parent
AOI_DIR = ROOT / "aoi"
AOI_FILE = AOI_DIR / "aoi.geojson"
OUTPUT_DIR = ROOT / "output"
WEB_DATA_DIR = ROOT.parent / "web" / "public" / "data"

DATASETS = {
    "no2": {
        "id": "COPERNICUS/S5P/OFFL/L3_NO2",
        "band": "tropospheric_NO2_column_number_density",
        "scale": 1113.2,
        "to_display": 1e6,  # mol/m² -> µmol/m²
        "unit": "µmol/m²",
    },
    "aod": {
        "id": "MODIS/061/MCD19A2_GRANULES",
        "band": "Optical_Depth_055",
        "scale": 1000,
        "to_display": 0.001,  # stored scale factor
        "unit": "unitless",
    },
    "co": {  # stretch goal
        "id": "COPERNICUS/S5P/OFFL/L3_CO",
        "band": "CO_column_number_density",
        "scale": 1113.2,
        "to_display": 1e3,  # mol/m² -> mmol/m²
        "unit": "mmol/m²",
    },
}

WEATHER = {"id": "ECMWF/ERA5_LAND/MONTHLY_AGGR",
           "bands": ["total_precipitation_sum", "u_component_of_wind_10m", "v_component_of_wind_10m"]}
BUILTUP = {"dynamic_world": "GOOGLE/DYNAMICWORLD/V1",
           "ghsl": "JRC/GHSL/P2023A/GHS_BUILT_S"}

# Map/raster extent [west, south, east, north]; covers every AOI including the rural reference.
MAP_BOUNDS = (105.95, -6.90, 107.05, -6.00)
TOWNSHIP_BUFFER_M = 10_000  # NO2/CO only, see gee.areas()
# Every pair of years (earlier -> later). The first pair sets the shared colour limit, so keep 2019 -> 2025 first.
DIFF_PAIRS = [(2019, 2025)] + [(a, b) for a in range(2019, 2026) for b in range(a + 1, 2026) if (a, b) != (2019, 2025)]
BUILTUP_YEARS = [2019, 2025]
