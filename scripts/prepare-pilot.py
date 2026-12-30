"""Create BASIN's small public-domain terrain extracts from downloaded USGS 3DEP tiles.

Run from repository root. See docs/geospatial/library-terrain.md for exact source files.
"""
from pathlib import Path
from datetime import datetime, timezone
import argparse
import hashlib
import json
import numpy as np
from PIL import Image
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from rasterio.windows import Window
from pyproj import Transformer

CENTER = (-95.5096256, 30.0123615)
WIDTHS = (160, 240, 480, 960, 1920, 3220)
GRID = 32
CRS = 'EPSG:32615'
DIGEST = 'b0c3061bffe17e9e046049de7d485cd5393abc3509c292a8ec5d2cba5f67e5db'
OLD_DIGEST = 'd49d1cdd5936c1696fb6dd53b0c05f0ccbc91c0d37618079692b2b6a1d1aafc5'


def read(path, checksum, width):
    with path.open('rb') as src:
        if hashlib.file_digest(src, 'sha256').hexdigest() != checksum:
            raise ValueError('Unexpected source tile version')
    with rasterio.open(path) as src:
        if src.crs.to_epsg() != 26915 or src.res != (1, 1):
            raise ValueError('Expected one-metre NAD83 UTM Zone 15N terrain')
        x, y = Transformer.from_crs('EPSG:4326', src.crs, always_xy=True).transform(*CENTER)
        row, col = src.index(x, y)
        pad = width // 2 + 5
        window = Window(col - pad, row - pad, pad * 2, pad * 2)
        values = src.read(1, window=window, masked=True)
        if values.shape != (2*pad, 2*pad) or values.mask.any() or not np.isfinite(values).all():
            raise ValueError('Incomplete source coverage')
        return values.data, src.window_transform(window), src.crs


def sample(src, width, size, method=Resampling.average):
    data, transform, epsg = src
    x, y = Transformer.from_crs('EPSG:4326', CRS, always_xy=True).transform(*CENTER)
    r = width / 2
    dest = np.full((size, size), np.nan, dtype='float64')
    reproject(data, dest, src_transform=transform, src_crs=epsg,
              dst_transform=from_bounds(x-r, y-r, x+r, y+r, size, size),
              dst_crs=CRS, resampling=method, dst_nodata=np.nan)
    if not np.isfinite(dest).all():
        raise ValueError('Incomplete transformed raster')
    return dest


def shade(data, side):
    """Exaggerated NW lighting for visual texture only. Never fed to solver."""
    dy, dx = np.gradient(data)
    # Soft clamp steep banks. No artificial topography or noise.
    light = 195 + 58*np.tanh((dx + dy) * 6)
    output = Image.fromarray(np.uint8(light))
    output.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
    output.save(f'public/pilot/{side}.webp', quality=92, method=6)


def build(current, previous):
    Path('public/pilot').mkdir(exist_ok=True)
    source = read(current, DIGEST, max(WIDTHS))
    old = read(previous, OLD_DIGEST, max(WIDTHS)) if previous else None
    result = {'retrievedAt': datetime.fromtimestamp(current.stat().st_mtime, timezone.utc).isoformat(),
              'center': CENTER, 'sha256': DIGEST, 'elevations': {}}
    for side in WIDTHS:
        grid = sample(source, side, GRID)
        result['elevations'][side] = grid.round(6).ravel().tolist()
        relief = sample(source, side, side, Resampling.bilinear).astype('float32')
        shade(relief, side)
        print(f'{side} m, cell means {grid.min():.3f}–{grid.max():.3f} m')
        if old:
            change = grid - sample(old, side, GRID)
            print(f'  B24 minus A18: bias {change.mean():.3f} m, '
                  f'MAE {np.abs(change).mean():.3f} m, RMS {np.sqrt(np.mean(change**2)):.3f} m, '
                  f'max abs {np.abs(change).max():.3f} m')
    Path('src/data/library-3dep.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('current', type=Path)
    parser.add_argument('--previous', type=Path)
    args = parser.parse_args()
    build(args.current, args.previous)
