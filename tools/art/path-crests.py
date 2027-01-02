"""Wet Pixels. Four enameled Journal crests with a row of seven inlaid stones.

python -B tools/art/path-crests.py [--ship | --check] [--proof NEW_DIRECTORY]
Columns are ranks 0–7. Rows follow PATH_IDS. Display at 24 or 48 CSS pixels.
"""
import argparse
from pathlib import Path
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/four-paths/crests.png"
INK, PALE = "#100f1c", "#fff4c4"
METALS = [
    ("#252537", "#48505d", "#73808a", "#a4acab"),
    ("#592834", "#944631", "#db8850", "#ffc886"),
    ("#323248", "#53607c", "#93aaba", "#e7f2e3"),
    ("#672f2a", "#b46530", "#ffba4d", "#fff2a1"),
]
# Deep enamel, reflected light, unlit stones, lit stones, bright facets.
TINTS = [
    ("#113338", "#21665b", "#102425", "#41e780", "#d9ffa0"),
    ("#182840", "#30516a", "#172237", "#50deff", "#d3fffa"),
    ("#491726", "#993723", "#331921", "#ff9635", "#fff08b"),
    ("#3a1738", "#732755", "#311635", "#ff5373", "#ffd4be"),
]


def bough(b):
    """Twisted sapwood forks around a diamond-shaped opening."""
    b.line(INK, (5, 6), (7, 10), (12, 14), (17, 9), (18, 5), width=3)
    b.poly("#ba652f", (9, 17), (11, 13), (11, 8), (14, 8), (13, 14), (16, 17))
    b.line("#eea24d", (8, 17), (12, 13), (13, 8))
    b.line("#f9d27f", (5, 6), (7, 10), (12, 14), (17, 9), (18, 5))
    b.line("#ffd693", (9, 16), (12, 13), (12, 9))
    b.line("#eea24d", (15, 11), (19, 9))
    b.line("#603325", (12, 14), (11, 17))
    for x, y in ((5, 5), (8, 6), (5, 12), (15, 5), (18, 4), (18, 12), (12, 3)):
        b.poly("#146547", (x-2, y), (x, y-2), (x+2, y), (x, y+3))
        b.poly("#55b65c", (x-1, y), (x, y-2), (x+1, y), (x, y+1))
        b.dot("#d6ed79", (x, y-1), (x-1, y))
    b.poly("#207349", (10, 7), (12, 4), (14, 7), (12, 10))
    b.line("#acfc78", (11, 7), (12, 5), (13, 7), (12, 8), (11, 7))
    b.dot(PALE, (12, 6))


def tower(b):
    """Crenellated keep under a pair of curving briars."""
    b.poly(INK, (6, 4), (17, 4), (17, 9), (15, 10), (17, 17), (6, 17), (8, 10), (6, 8))
    b.poly("#60758d", (9, 8), (14, 8), (16, 17), (7, 17))
    b.poly("#abc1bf", (9, 9), (12, 9), (11, 16), (7, 16))
    b.rect("#506173", 7, 6, 16, 8)
    for x in (7, 11, 15):
        b.rect("#a5c1c5", x, 3, x+1, 7)
        b.rect("#f6edce", x, 3, x+1, 3)
    b.line("#cee4d9", (7, 6), (16, 6))
    b.line("#3e4961", (8, 11), (14, 11))
    b.line("#3e4961", (8, 14), (15, 14))
    b.line("#41455a", (10, 9), (10, 10))
    b.line("#424459", (9, 12), (9, 13))
    b.line("#94a7ae", (14, 12), (14, 13))
    b.poly(INK, (10, 17), (10, 13), (11, 12), (13, 13), (13, 17))
    b.rect("#ef8031", 11, 14, 12, 16)
    b.line("#ffdd6e", (11, 14), (11, 15))
    for side in (-1, 1):
        x = lambda u: 12 + side*u - int(side == 1)
        b.line("#12313e", (x(4), 17), (x(8), 13), (x(9), 8), width=2)
        b.line("#54a578", (x(4), 16), (x(8), 12), (x(9), 8))
        b.line("#90d48b", (x(8), 12), (x(6), 10))
        b.line("#7fb582", (x(6), 14), (x(10), 13))


def anvil(b):
    """Hot billet, steel horn and white-hot sparks."""
    b.poly(INK, (4, 9), (19, 9), (19, 12), (15, 13), (17, 17), (6, 17), (9, 13), (6, 12))
    b.poly("#54627b", (5, 10), (18, 10), (18, 11), (14, 12), (13, 14), (16, 16), (7, 16), (10, 14), (9, 12))
    b.poly("#c1d2c8", (6, 10), (15, 10), (10, 12))
    b.line("#f2e3b2", (8, 16), (11, 13))
    b.line("#a7c0c4", (6, 16), (16, 16))
    b.line("#fff1cc", (5, 10), (18, 10))
    b.rect("#dd3932", 7, 8, 16, 9)
    b.rect("#ff9d24", 8, 8, 15, 8)
    b.poly("#f76318", (8, 8), (10, 4), (10, 6), (13, 1), (13, 6), (16, 4), (15, 8))
    b.poly("#ffbb26", (9, 8), (12, 4), (12, 7), (14, 6), (14, 8))
    b.line("#fffdac", (11, 8), (12, 6), (13, 8))
    b.dot("#ffe18b", (7, 6), (16, 3), (18, 6), (8, 3))


def eye(b):
    """A red eye with a dark slit sealed in a cut mirror."""
    b.poly(INK, (4, 10), (11, 2), (19, 10), (11, 18))
    b.poly("#a82759", (5, 10), (11, 3), (18, 10), (11, 17))
    b.line("#f46d73", (5, 10), (11, 3), (18, 10))
    b.line("#f39ebe", (12, 16), (17, 11))
    b.poly("#2d0d28", (3, 10), (8, 6), (15, 6), (20, 10), (15, 14), (8, 14))
    b.poly("#ffd3ab", (5, 10), (9, 7), (14, 7), (18, 10), (14, 13), (9, 13))
    b.ellipse("#c2244e", 8, 7, 15, 13)
    b.line("#ff6963", (9, 10), (10, 12), (13, 12), (14, 10))
    b.poly(INK, (10, 10), (11, 6), (13, 10), (12, 14))
    b.dot("#fff7de", (10, 8), (10, 9), (11, 8), (14, 11))
    b.line("#f7b976", (4, 9), (8, 6), (15, 6), (19, 9))
    b.dot(PALE, (11, 3), (11, 16))


def draw():
    doc = Drawing(24, 24, count=32, clip="crests", pivot=(12, 12))
    for row, motif in enumerate((bough, tower, anvil, eye)):
        dark, light, cold, lit, gem = TINTS[row]
        for rank in range(8):
            b = doc.cel("ink", row*8+rank)
            shade, low, high, edge = METALS[0 if not rank else 1 if rank < 3 else 2 if rank < 6 else 3]
            b.poly(INK, (1, 5), (6, 3), (11, 0), (17, 3), (22, 5), (20, 16), (17, 20), (6, 20), (3, 16))
            b.poly(low, (2, 6), (11, 1), (21, 6), (19, 16), (16, 19), (7, 19), (4, 16))
            b.poly(dark, (4, 6), (11, 2), (19, 6), (18, 15), (16, 17), (7, 17), (5, 15))
            b.poly(light, (6, 8), (12, 3), (17, 8), (15, 13), (8, 13))
            b.line(high, (4, 15), (2, 6), (11, 1), (21, 6))
            b.line(edge, (2, 6), (6, 4))
            b.line(shade, (8, 18), (17, 18), (19, 16), (21, 7))
            motif(b)
            if rank >= 5:
                for side in (-1, 1):
                    x = lambda u: 12 + side*u - int(side == 1)
                    b.poly(shade, (x(9), 17), (x(12), 10), (x(12), 15))
                    b.line(high, (x(9), 16), (x(12), 10))
                    b.line(edge, (x(11), 12), (x(12), 10))
                    if rank == 7:
                        b.line(high, (x(9), 5), (x(11), 1), (x(11), 5))
                        b.dot(PALE, (x(11), 1), (x(9), 3))
            b.rect(INK, 0, 18, 23, 22)
            b.rect(shade, 1, 19, 22, 22)
            b.line(high, (1, 20), (1, 18), (22, 18), (22, 20))
            b.line(low, (2, 22), (21, 22))
            b.dot(edge, (2, 18), (3, 18), (19, 22))
            for index in range(7):
                x = 2+3*index
                b.rect(INK, x, 19, x+1, 21)
                b.rect(lit if index < rank else cold, x, 19, x+1, 21)
                if index < rank:
                    b.dot(gem, (x, 19))
            if not rank:
                # Locked enamel is still legible as a silhouette.
                value = ImageOps.grayscale(b.image)
                muted = ImageOps.colorize(value, "#121225", "#bdc6c5").convert("RGBA")
                muted.putalpha(b.image.getchannel("A"))
                b.image.paste(muted)
    return doc


def main():
    args = argparse.ArgumentParser(description=__doc__)
    mode = args.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--ship", action="store_true")
    args.add_argument("--proof", type=Path)
    opts = args.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = opts.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="crests-"))
    doc = draw()
    doc.save(out / "source", sheets=(8, 4))
    meta = export(doc, out / "atlas", columns=8, godot=False)
    with Image.open(out / "atlas/crests.png") as atlas:
        image = atlas.convert("RGBA")
    assert tuple(meta["pivot"]) == doc.pivot and image.size == (192, 96)
    assert not any(image.getchannel("A").histogram()[1:-1])
    assert len({doc.flatten(i).tobytes() for i in range(doc.count)}) == 32
    for i, frame in enumerate(meta["clips"]["crests"]["frames"]):
        x, y = 24*(i % 8), 24*(i // 8)
        assert frame["rect"] == [x, y, 24, 24]
        assert image.crop((x, y, x+24, y+24)).tobytes() == doc.flatten(i).tobytes()
    panel = Image.new("RGB", image.size, "#19262c")
    panel.paste(image, mask=image.getchannel("A"))
    for label, src, scale in (("contact", panel, 6), ("phone", panel, 2), ("value", ImageOps.grayscale(panel), 2)):
        src.resize((image.width*scale, image.height*scale), Image.Resampling.NEAREST).save(out / (label+".png"))
    if opts.ship:
        image.save(PUBLIC, optimize=True)
    if opts.check or opts.ship:
        with Image.open(PUBLIC) as png:
            assert png.size == image.size and png.convert("RGBA").tobytes() == image.tobytes()
    print(f"{out} · 32 static crests · {image.width*image.height*4:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
