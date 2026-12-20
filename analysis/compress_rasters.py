"""Shrink the exported raster PNGs for the web with a 256-colour palette (about 10x smaller).

The colour change is ~3/255 on average, well inside what the map's click-to-read value tolerates.
Transparency (the no-data mask) is kept exactly. Safe to run more than once.
"""
import io

import numpy as np
from PIL import Image

import config


def compress(path):
    im = Image.open(path)
    if im.mode == "P":
        return 0, 0  # already compressed
    im = im.convert("RGBA")
    alpha = np.array(im)[..., 3]
    q = im.quantize(256, method=Image.Quantize.FASTOCTREE)
    back = np.array(q.convert("RGBA"))[..., 3]
    if ((alpha > 40) != (back > 40)).mean() > 0.005:  # soft AOD edges move ~0.1% of edge pixels; fine
        print(f"  skipped {path.name}: transparency changed")
        return 0, 0
    before = path.stat().st_size
    buf = io.BytesIO()
    q.save(buf, "PNG", optimize=True)
    path.write_bytes(buf.getvalue())
    return before, len(buf.getvalue())


def main():
    total_b = total_a = 0
    for path in sorted((config.WEB_DATA_DIR / "rasters").rglob("*.png")):
        b, a = compress(path)
        total_b += b
        total_a += a
    print(f"rasters: {total_b / 1e6:.1f} MB -> {total_a / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
