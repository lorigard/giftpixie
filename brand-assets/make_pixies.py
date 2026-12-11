"""Make theme-colored copies of the pixie from pixie-only-master.png.

Only the aqua parts (dress, wings, hair flower) are recolored; skin, hair, wand and
star keep their original colors, and the original shading carries over.

Usage: python make_pixies.py OUT_DIR [HEIGHT]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).parent
MASTER = HERE / "pixie-only-master.png"

# Theme -> dress/wing color. "brand" keeps the original aqua.
THEMES = {
    "brand": None,
    "christmas": "#1F9D55",
    "hanukkah": "#2F5FD0",
    "valentines": "#D7263D",
    "easter": "#FBE27A",
    "mothers": "#9B7BD8",
    "fathers": "#3D7BE0",
    "birthday": "#F28C28",
    "wedding": "#F2E6D0",
    "anniversary": "#D4A017",
    "babyshower": "#8EDCC6",
    "graduation": "#6A3FB5",
}

BASE_S, BASE_V = 0.87, 0.87  # average saturation/brightness of the master's aqua


def clean(rgba: np.ndarray) -> np.ndarray:
    """Drop faint specks around the figure: keep only the largest solid shape."""
    a = rgba[..., 3]
    solid = a > 50
    labels, n = ndimage.label(ndimage.binary_dilation(solid, iterations=3))
    if n:
        sizes = ndimage.sum(solid, labels, range(1, n + 1))
        keep = labels == (int(np.argmax(sizes)) + 1)
        rgba[..., 3] = np.where(keep & (a > 20), a, 0)
    return rgba


def hex_hsv(color: str) -> tuple[float, float, float]:
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    h, s, v = Image.new("RGB", (1, 1), (r, g, b)).convert("HSV").getpixel((0, 0))
    return h / 255, s / 255, v / 255


def recolor(rgba: np.ndarray, color: str | None) -> np.ndarray:
    if color is None:
        return rgba.copy()
    rgb = Image.fromarray(rgba[..., :3])
    hsv = np.asarray(rgb.convert("HSV")).astype(float) / 255
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    deg = h * 360
    # How "aqua" each pixel is: full inside 170-205 degrees, fading out over 10 degrees,
    # and ignoring near-gray pixels (white sparkles inside the wings stay white).
    hue_w = np.clip(1 - np.maximum(0, np.maximum(165 - deg, deg - 205)) / 10, 0, 1)
    sat_w = np.clip((s - 0.12) / 0.15, 0, 1)
    w = hue_w * sat_w

    th, ts, tv = hex_hsv(color)
    nh = np.full_like(h, th)
    ns = np.clip(s * ts / BASE_S, 0, 1)
    nv = np.clip(v * tv / BASE_V, 0, 1)
    new = np.stack([nh, ns, nv], -1)
    new_rgb = np.asarray(Image.fromarray((new * 255).round().astype(np.uint8), "HSV").convert("RGB")).astype(float)

    out = rgba.astype(float).copy()
    out[..., :3] = rgba[..., :3] * (1 - w[..., None]) + new_rgb * w[..., None]
    return out.round().astype(np.uint8)


def main() -> None:
    out_dir = Path(sys.argv[1])
    height = int(sys.argv[2]) if len(sys.argv) > 2 else 320
    out_dir.mkdir(parents=True, exist_ok=True)
    rgba = clean(np.asarray(Image.open(MASTER).convert("RGBA")).copy())
    box = Image.fromarray(rgba).getbbox()
    for name, color in THEMES.items():
        im = Image.fromarray(recolor(rgba, color)).crop(box)
        im = im.resize((round(im.width * height / im.height), height), Image.LANCZOS)
        im.save(out_dir / f"pixie-{name}.png", optimize=True)
        print(out_dir / f"pixie-{name}.png", im.size)


if __name__ == "__main__":
    main()
