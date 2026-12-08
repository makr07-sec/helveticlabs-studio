"""Turn the raw screenshots into the site's images.

Input:  site/shots-src/<scene>-<theme>.png  (2400x1500, from `npm run screenshots`)
Output: site/public/shots/<scene>-<theme>-{1200,2400}.webp
        site/public/og-card.png              (1200x630, from home-light)
        site/public/{icon.svg,favicon.ico,apple-touch-icon.png}

Run: npm run site:images
"""

from pathlib import Path
import shutil
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "site" / "shots-src"
PUBLIC = ROOT / "site" / "public"
SHOTS = PUBLIC / "shots"
ICONS = ROOT / "branding" / "icons"

SCENES = ["home", "editor", "markdown", "quickopen"]
THEMES = ["dark", "light"]
WIDTHS = [1200, 2400]
GRAPHITE = (12, 13, 16)
# The site opens in Paper, so the link preview does too: the bar colour #ebe8e1 as the frame.
PAPER_BAND = (235, 232, 225)


def webp(img: Image.Image, width: int, dest: Path) -> None:
    height = round(img.height * width / img.width)
    out = img if img.width == width else img.resize((width, height), Image.Resampling.LANCZOS)
    out.save(dest, "WEBP", quality=86, method=6)


def og_card(home: Image.Image, dest: Path) -> None:
    # The top of the Home page carries the wordmark, so a framed crop of it is the card.
    card = Image.new("RGB", (1200, 630), PAPER_BAND)
    inner_w = 1120
    shot = home.resize((inner_w, round(home.height * inner_w / home.width)), Image.Resampling.LANCZOS)
    shot = shot.crop((0, 0, inner_w, 590))
    card.paste(shot, (40, 40))
    card.save(dest, "PNG", optimize=True)


def main() -> int:
    missing = [f"{s}-{t}.png" for s in SCENES for t in THEMES if not (SRC / f"{s}-{t}.png").exists()]
    if missing:
        print("missing screenshots (run npm run screenshots):", ", ".join(missing))
        return 1
    SHOTS.mkdir(parents=True, exist_ok=True)
    total = 0
    for scene in SCENES:
        for theme in THEMES:
            img = Image.open(SRC / f"{scene}-{theme}.png").convert("RGB")
            for width in WIDTHS:
                dest = SHOTS / f"{scene}-{theme}-{width}.webp"
                webp(img, width, dest)
                total += dest.stat().st_size
    og_card(Image.open(SRC / "home-light.png").convert("RGB"), PUBLIC / "og-card.png")

    shutil.copyfile(ICONS / "icon.svg", PUBLIC / "icon.svg")
    shutil.copyfile(ICONS / "app.ico", PUBLIC / "favicon.ico")
    big = Image.open(ICONS / "icon-512.png").convert("RGBA")
    touch = Image.new("RGBA", (180, 180), GRAPHITE + (255,))
    touch.alpha_composite(big.resize((180, 180), Image.Resampling.LANCZOS))
    touch.convert("RGB").save(PUBLIC / "apple-touch-icon.png", "PNG", optimize=True)

    print(f"{len(SCENES) * len(THEMES) * len(WIDTHS)} webp files, {total / 1e6:.1f} MB; og-card.png; icons")
    return 0


if __name__ == "__main__":
    sys.exit(main())
