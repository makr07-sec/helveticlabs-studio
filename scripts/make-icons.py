"""Render the HelveticLabs Studio icon set from one geometry.

Outputs go to branding/icons/ and are committed, so a normal build does not
need Python. Re-run after changing the geometry:  npm run icons
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "branding" / "icons"
SITE = ROOT / "site" / "public"
CORE_MEDIA = ROOT / "extensions" / "helveticlabs-studio-core" / "media"

S = 1024  # master canvas
BG_TOP = (30, 31, 37)
BG_BOTTOM = (13, 14, 17)
BORDER = (52, 54, 62)
RED = (229, 72, 77)
WHITE = (244, 244, 246)

# Mountain ridge, same shape as the HelveticLabs banner, left foot to right foot.
RIDGE = [
    (176, 770),
    (318, 600),
    (410, 470),
    (470, 340),
    (512, 252),
    (556, 262),
    (612, 380),
    (668, 420),
    (712, 470),
    (848, 770),
]
CROSS_CENTER = (500, 560)


def squircle_mask(size: int, margin: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (margin, margin, size - margin, size - margin), radius=radius, fill=255
    )
    return mask


def vertical_gradient(size: int, top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    grad = Image.new("RGB", (1, size))
    for y in range(size):
        t = y / (size - 1)
        grad.putpixel((0, y), tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return grad.resize((size, size))


def draw_cross(draw: ImageDraw.ImageDraw, center: tuple[int, int], arm: int, width: int, fill) -> None:
    cx, cy = center
    draw.rectangle((cx - arm, cy - width // 2, cx + arm, cy + width // 2), fill=fill)
    draw.rectangle((cx - width // 2, cy - arm, cx + width // 2, cy + arm), fill=fill)


def render(small: bool) -> Image.Image:
    """Master render. `small` thickens strokes so 16-32 px stay readable."""
    margin, radius = (40, 230) if small else (64, 220)
    stroke = 104 if small else 58
    arm, bar = (118, 70) if small else (92, 46)

    mask = squircle_mask(S, margin, radius)
    icon = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    icon.paste(vertical_gradient(S, BG_TOP, BG_BOTTOM), (0, 0), mask)

    # Soft red glow behind the peak.
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((300, 140, 724, 560), fill=(*RED, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(110))
    glow.putalpha(ImageChops.multiply(glow.getchannel("A"), mask))
    icon = Image.alpha_composite(icon, glow)

    d = ImageDraw.Draw(icon)
    if not small:
        inner = squircle_mask(S, margin + 6, radius - 6)
        ring = ImageChops.subtract(mask, inner)
        border = Image.new("RGBA", (S, S), (*BORDER, 255))
        icon.paste(border, (0, 0), ring)
        d = ImageDraw.Draw(icon)

    ridge = RIDGE
    if small:
        # Fewer kinks: they blur into noise at 16 px.
        ridge = [(160, 790), (360, 520), (512, 236), (664, 520), (864, 790)]
    d.line(ridge, fill=(*RED, 255), width=stroke, joint="curve")
    for x, y in (ridge[0], ridge[-1]):
        r = stroke // 2
        d.ellipse((x - r, y - r, x + r, y + r), fill=(*RED, 255))

    center = (512, 600) if small else CROSS_CENTER
    draw_cross(d, center, arm, bar, (*WHITE, 255))
    return icon


def svg() -> str:
    pts = " ".join(f"{x},{y}" for x, y in RIDGE)
    cx, cy = CROSS_CENTER
    arm, bar = 92, 46
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="HelveticLabs Studio">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1e1f25"/>
      <stop offset="1" stop-color="#0d0e11"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.34" r="0.32">
      <stop offset="0" stop-color="#e5484d" stop-opacity="0.32"/>
      <stop offset="1" stop-color="#e5484d" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="64" y="64" width="896" height="896" rx="220" fill="url(#bg)" stroke="#34363e" stroke-width="6"/>
  <rect x="64" y="64" width="896" height="896" rx="220" fill="url(#glow)"/>
  <polyline points="{pts}" fill="none" stroke="#e5484d" stroke-width="58" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="{cx - arm}" y="{cy - bar // 2}" width="{2 * arm}" height="{bar}" fill="#f4f4f6"/>
  <rect x="{cx - bar // 2}" y="{cy - arm}" width="{bar}" height="{2 * arm}" fill="#f4f4f6"/>
</svg>
"""


SMALL_RIDGE = [(160, 790), (360, 520), (512, 236), (664, 520), (864, 790)]


def svg_small() -> str:
    """Title bar icon (16 px): the thick small-size geometry."""
    pts = " ".join(f"{x},{y}" for x, y in SMALL_RIDGE)
    cx, cy, arm, bar = 512, 600, 118, 70
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect x="40" y="40" width="944" height="944" rx="230" fill="#17181d"/>
  <polyline points="{pts}" fill="none" stroke="#e5484d" stroke-width="104" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="{cx - arm}" y="{cy - bar // 2}" width="{2 * arm}" height="{bar}" fill="#f4f4f6"/>
  <rect x="{cx - bar // 2}" y="{cy - arm}" width="{bar}" height="{2 * arm}" fill="#f4f4f6"/>
</svg>
"""


def svg_letterpress(color: str, opacity: float) -> str:
    """Empty-editor watermark: the mark alone, one quiet color."""
    pts = " ".join(f"{x},{y}" for x, y in RIDGE)
    cx, cy = CROSS_CENTER
    arm, bar = 92, 46
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="120 200 784 640">
  <g opacity="{opacity}">
    <polyline points="{pts}" fill="none" stroke="{color}" stroke-width="58" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="{cx - arm}" y="{cy - bar // 2}" width="{2 * arm}" height="{bar}" fill="{color}"/>
    <rect x="{cx - bar // 2}" y="{cy - arm}" width="{bar}" height="{2 * arm}" fill="{color}"/>
  </g>
</svg>
"""


def to_bmp(img: Image.Image, size: tuple[int, int], bg=(13, 14, 17)) -> Image.Image:
    canvas = Image.new("RGB", size, bg)
    side = min(size) - 8
    icon = img.resize((side, side), Image.Resampling.LANCZOS)
    canvas.paste(icon, ((size[0] - side) // 2, (size[1] - side) // 2), icon)
    return canvas


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    SITE.mkdir(parents=True, exist_ok=True)
    CORE_MEDIA.mkdir(parents=True, exist_ok=True)

    big = render(small=False)
    small = render(small=True)

    def at(px: int) -> Image.Image:
        src = small if px <= 32 else big
        return src.resize((px, px), Image.Resampling.LANCZOS)

    ico_sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
    frames = [at(px) for px in ico_sizes]
    frames[-1].save(OUT / "app.ico", sizes=[(p, p) for p in ico_sizes], append_images=frames[:-1])
    at(70).save(OUT / "code_70x70.png")
    at(150).save(OUT / "code_150x150.png")
    at(512).save(OUT / "icon-512.png")

    to_bmp(big, (164, 314)).save(OUT / "installer-wizard.bmp")
    to_bmp(big, (55, 58)).save(OUT / "installer-small.bmp")

    favicon = [at(px) for px in (16, 32, 48)]
    favicon[-1].save(SITE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=favicon[:-1])
    at(192).save(SITE / "icon-192.png")
    at(512).save(SITE / "icon-512.png")
    at(180).save(SITE / "apple-touch-icon.png")

    for name, text in {
        "code-icon.svg": svg_small(),
        "letterpress-dark.svg": svg_letterpress("#ffffff", 0.07),
        "letterpress-light.svg": svg_letterpress("#000000", 0.07),
    }.items():
        (OUT / name).write_text(text, encoding="utf-8", newline="\n")

    mark = svg()
    (OUT / "icon.svg").write_text(mark, encoding="utf-8", newline="\n")
    (SITE / "icon.svg").write_text(mark, encoding="utf-8", newline="\n")
    (CORE_MEDIA / "icon.svg").write_text(mark, encoding="utf-8", newline="\n")
    at(128).save(CORE_MEDIA / "icon.png")
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
