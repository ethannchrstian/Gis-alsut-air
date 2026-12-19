"""Milestone 0 check: authenticate and print band names for every dataset."""
import ee
import config

ee.Initialize(project=config.EE_PROJECT)
for key, d in {**config.DATASETS, "weather": {"id": config.WEATHER["id"]}}.items():
    img = ee.ImageCollection(d["id"]).filterDate("2023-01-01", "2023-02-01").first()
    print(f"{key:8s} {d['id']}\n         {img.bandNames().getInfo()}")
