"""Make the app icons from pixie-only-master.png: the pixie on a deep-teal glow with a glitter trail.

Writes into OUT_DIR (normally ../public):
  icon-512.png           full-bleed square (installed app, "any" purpose)
  icon-maskable-512.png  same art, pixie inside Android's round safe zone
  icon-180.png           iPhone / iPad Home Screen (apple-touch-icon)
  favicon.png            browser tab (64 px)

Icons are opaque squares: iOS and Android add their own rounded corners.
Usage: python make_icons.py OUT_DIR
"""
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from make_pixies import MASTER, clean

S = 2048  # draw large, then shrink for smooth edges
GOLD, WHITE, AQUA = (255, 191, 36), (255, 255, 255), (0, 207, 234)


def background() -> Image.Image:
    """Deep Teal, brighter behind the pixie, darker at the corners."""
    y, x = np.mgrid[0:S, 0:S].astype(float) / S
    d = np.clip(np.hypot(x - 0.45, y - 0.42) / 0.75, 0, 1)
    inner, outer = np.array([0, 140, 160]), np.array([0, 62, 76])
    rgb = inner * (1 - d[..., None]) + outer * d[..., None]
    return Image.fromarray(rgb.round().astype(np.uint8), "RGB").convert("RGBA")


def star(draw: ImageDraw.ImageDraw, x: float, y: float, r: float, fill) -> None:
    """Four-point twinkle, like the header's sparkle trail."""
    k, l = r * 0.3, r * 1.6
    pts = [(x, y - l), (x + k, y - k), (x + l, y), (x + k, y + k), (x, y + l), (x - k, y + k), (x - l, y), (x - k, y - k)]
    draw.polygon(pts, fill=fill)


def glitter(size: int, wand: tuple[float, float], scale: float) -> Image.Image:
    """A curved trail of stars and dots arcing up from the wand, with a soft glow."""
    layer = Image.new("RGBA", (size, size))
    d = ImageDraw.Draw(layer)
    sx, sy = wand
    # Quadratic curve from the wand star, sweeping up and back over the pixie's head.
    bx, by = sx + 40 * scale, sy - 640 * scale
    ex, ey = sx - 1000 * scale, sy - 560 * scale
    colors = [GOLD, WHITE, AQUA]
    n = 15
    for i in range(n):
        t = (i + 1) / (n + 1)
        x = (1 - t) ** 2 * sx + 2 * (1 - t) * t * bx + t * t * ex
        y = (1 - t) ** 2 * sy + 2 * (1 - t) * t * by + t * t * ey
        r = (44 - 26 * t) * scale
        c = colors[i % 3]
        if i % 3 == 0:
            star(d, x, y, r, c + (255,))
        else:
            d.ellipse([x - r * 0.45, y - r * 0.45, x + r * 0.45, y + r * 0.45], fill=c + (235,))
    # Fine glitter dust scattered around the trail.
    rnd = random.Random(7)
    for _ in range(90):
        t = rnd.random()
        x = (1 - t) ** 2 * sx + 2 * (1 - t) * t * bx + t * t * ex + rnd.gauss(0, 70 * scale)
        y = (1 - t) ** 2 * sy + 2 * (1 - t) * t * by + t * t * ey + rnd.gauss(0, 70 * scale)
        r = rnd.uniform(3, 8) * scale
        d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.choice(colors) + (rnd.randint(150, 230),))
    glow = layer.filter(ImageFilter.GaussianBlur(14 * scale))
    return Image.alpha_composite(glow, layer)


def compose(pixie_frac: float) -> Image.Image:
    """The icon at S×S with the pixie's width a fraction of the icon."""
    rgba = clean(np.asarray(Image.open(MASTER).convert("RGBA")).copy())
    pix = Image.fromarray(rgba)
    box = pix.getbbox()
    pix = pix.crop(box)
    w = int(S * pixie_frac)
    h = round(pix.height * w / pix.width)
    pix = pix.resize((w, h), Image.LANCZOS)
    # Centre the figure, nudged down and left so the trail has room above.
    x0 = (S - w) // 2 + int(S * 0.01)
    y0 = (S - h) // 2 + int(S * 0.07)
    # The wand's star in the master is near (1110, 375); map it into the icon.
    scale = w / (box[2] - box[0])
    wand = (x0 + (1110 - box[0]) * scale, y0 + (375 - box[1]) * scale)

    icon = background()
    # Soft aqua halo behind the pixie so she lifts off the background.
    halo = Image.new("RGBA", (S, S))
    ImageDraw.Draw(halo).ellipse([x0 + w * 0.1, y0 + h * 0.05, x0 + w * 0.9, y0 + h * 0.85], fill=AQUA + (70,))
    icon = Image.alpha_composite(icon, halo.filter(ImageFilter.GaussianBlur(S * 0.08)))
    icon = Image.alpha_composite(icon, glitter(S, wand, pixie_frac / 0.78))
    layer = Image.new("RGBA", (S, S))
    layer.paste(pix, (x0, y0), pix)
    return Image.alpha_composite(icon, layer).convert("RGB")


def main() -> None:
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    full = compose(0.78)
    safe = compose(0.62)  # Android may crop to a circle 80% of the width
    for name, im, px in [("icon-512.png", full, 512), ("icon-maskable-512.png", safe, 512), ("icon-180.png", full, 180), ("favicon.png", full, 64)]:
        im.resize((px, px), Image.LANCZOS).save(out / name, optimize=True)
        print(out / name)


if __name__ == "__main__":
    main()
