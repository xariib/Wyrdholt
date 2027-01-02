"""Wet Pixels native 16px marks for monster variants and six knowledge ranks.

python -B tools/art/bestiary.py [--ship | --check] [--proof PATH]
"""
import argparse
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/bestiary"
INK, RUST, BRASS, GOLD, CREAM = "#0e1520", "#813e31", "#c47837", "#ffba43", "#fff4b1"


def variants():
    d = Drawing(16, 16, count=5, pivot=(8, 8), clip="variants")
    # Ancient. A split standing stone carrying an alder stave.
    b = d.cel("ink", 0)
    b.poly(INK, (1, 14), (3, 10), (3, 3), (6, 0), (11, 1), (13, 4), (13, 11), (15, 14))
    b.poly("#35575b", (2, 13), (4, 9), (4, 3), (7, 1), (11, 2), (12, 4), (12, 11), (14, 13))
    b.poly("#426b60", (4, 12), (4, 3), (7, 1), (10, 2), (10, 10), (8, 11))
    b.line("#c8e988", (3, 9), (4, 3), (7, 1), (9, 1))
    b.line("#73916b", (10, 2), (12, 4), (12, 9))
    b.line("#7bac4d", (2, 13), (4, 11), (5, 11), (7, 13))
    b.line("#659748", (10, 12), (13, 11), (14, 13))
    b.line("#47d499", (7, 10), (7, 4), (8, 4), (8, 10))
    b.line("#b8ffbd", (5, 4), (8, 7), (10, 5))
    b.line("#edffca", (8, 3), (8, 10))
    b.dot("#b6df62", (1, 12), (4, 11), (11, 12), (13, 10), (9, 2))
    b.dot("#8dbe59", (13, 4), (2, 7), (5, 3), (8, 14))

    # Corrupted. Thorn lids and a hot red eye.
    b = d.cel("ink", 1)
    b.poly(INK, (0, 3), (4, 5), (5, 1), (8, 4), (12, 1), (12, 5), (15, 3),
           (13, 11), (11, 12), (8, 15), (5, 12), (2, 11))
    b.poly("#882457", (0, 2), (4, 6), (4, 2), (8, 5), (12, 1), (12, 6), (15, 3), (13, 9), (9, 12), (8, 15), (6, 12), (2, 10))
    b.line("#f05764", (0, 2), (3, 6), (5, 5), (4, 2), (8, 5), (11, 3))
    b.line("#ef536c", (5, 12), (7, 13), (8, 15))
    b.line("#e74c76", (13, 9), (11, 12), (10, 12))
    b.dot("#ff9d67", (0, 2), (4, 2), (12, 1), (15, 3))
    b.poly("#35142d", (1, 7), (8, 4), (14, 6), (13, 9), (8, 12), (3, 10))
    b.poly("#ff3656", (2, 8), (6, 6), (10, 6), (13, 8), (9, 11), (6, 11))
    b.ellipse("#ffad6e", 5, 6, 10, 10)
    b.rect("#2e0e1c", 7, 6, 8, 10)
    b.dot("#fff9d1", (6, 7), (7, 7), (9, 9))

    # Ethereal. Two cold wisps coil around a white ember.
    b = d.cel("ink", 2)
    b.poly("#4045a1", (2, 8), (9, 0), (8, 7), (13, 4), (14, 9), (11, 14), (5, 14), (2, 11))
    b.poly("#318ec9", (1, 7), (8, 1), (7, 7), (12, 3), (11, 7), (14, 6), (12, 11), (8, 14), (4, 13))
    b.poly("#60f0eb", (3, 10), (5, 6), (6, 9), (12, 3), (9, 10), (12, 9), (9, 13), (5, 12))
    b.line("#57cbff", (7, 0), (3, 4), (2, 7))
    b.poly("#e0ffff", (5, 10), (8, 7), (8, 10), (9, 10), (7, 12))
    b.dot("#75f1ed", (2, 2), (13, 2), (0, 9), (14, 12), (12, 14))

    # Gilded. A three-point crown hammered around a garnet.
    b = d.cel("ink", 3)
    b.poly(INK, (0, 3), (5, 6), (8, 0), (11, 6), (15, 3), (13, 14), (2, 14))
    b.poly(RUST, (0, 4), (5, 7), (8, 1), (11, 7), (15, 4), (12, 13), (3, 13))
    b.poly(BRASS, (1, 4), (6, 8), (8, 2), (11, 8), (14, 4), (13, 11), (2, 11))
    b.line(GOLD, (1, 4), (4, 8), (6, 7), (8, 2), (10, 7), (12, 7), (14, 4))
    b.rect(GOLD, 2, 10, 13, 11)
    b.line(CREAM, (2, 10), (6, 10))
    b.line(GOLD, (3, 13), (12, 13))
    b.poly("#9a2841", (5, 10), (8, 7), (10, 10), (8, 12))
    b.dot("#ff7850", (8, 8), (9, 10), (8, 11))
    b.dot(CREAM, (7, 9), (1, 4), (8, 1), (14, 4), (4, 8), (1, 10), (10, 13))

    # Albino. The rose eyes and pale ear tufts read separately from the crown.
    b = d.cel("ink", 4)
    b.poly("#758cab", (0, 0), (5, 5), (10, 5), (15, 0), (14, 7), (15, 10), (8, 15), (0, 10), (1, 7))
    b.poly("#d8e6e9", (1, 1), (6, 5), (9, 5), (14, 1), (13, 7), (15, 9), (8, 14), (0, 9), (2, 7))
    b.poly("#fa95ae", (2, 3), (5, 6), (3, 7))
    b.poly("#fa95ae", (13, 3), (10, 6), (12, 7))
    b.poly("#fffdf1", (3, 7), (7, 4), (9, 4), (12, 7), (8, 13))
    for x, u in ((3, 1), (12, -1)):
        b.line("#892944", (x, 8), (x+u, 9), (x+2*u, 9))
        b.dot("#fa4a75", (x+u, 8), (x+2*u, 8))
        b.dot("#fffdf1", (x, 10), (x, 3), (x-u, 6))
    b.rect("#60324a", 7, 12, 8, 12)
    b.dot("#ff7596", (7, 11))
    return d


def ranks():
    d = Drawing(16, 16, count=7, pivot=(8, 8), clip="ranks")
    for i, (light, fill, shade) in enumerate([
        ("#9fadb3", "#5a6773", "#3c4651"), ("#ffdb93", "#b06736", "#623438"),
        ("#baf291", "#79a34e", "#31514b"), ("#c5fcff", "#4eacc9", "#1a5268"),
        ("#eab3f3", "#a176de", "#613863"), ("#fff4b2", "#f7b348", "#7c4250"),
        ("#e2ffed", "#64e8c2", "#23636e"),
    ]):
        b = d.cel("ink", i)
        # A book shape with corner clasps. The number of lit spine cuts follows rank.
        b.rect(INK, 2, 1, 13, 14)
        b.rect(fill, 3, 1, 12, 13)
        b.rect(shade, 5, 2, 11, 10)
        b.line(light, (3, 11), (3, 2), (4, 1), (11, 1))
        b.line(light, (4, 12), (11, 12))
        b.line(shade, (12, 11), (12, 13))
        b.line(shade, (3, 13), (4, 14), (11, 14))
        b.dot(light, (3, 12), (4, 2), (12, 1))
        b.line(shade, (4, 2), (4, 10))
        b.dot(fill, (6, 2), (10, 2), (6, 10), (10, 10))
        if i:
            b.line(fill, (6, 4), (8, 6), (10, 4))
            b.line(light, (8, 4), (8, 9))
        for r in range(i):
            b.dot(CREAM, (3, 2+r*2), (4, 2+r*2))
        if i >= 4:
            b.line(GOLD, (11, 9), (11, 13))
            b.dot(CREAM, (11, 11))
        if i >= 5:
            b.line(GOLD, (5, 10), (5, 14))
            b.dot(CREAM, (5, 11))
        if i == 6:
            b.line(GOLD, (12, 0), (12, 6))
            b.line(GOLD, (9, 3), (15, 3))
            b.rect(CREAM, 11, 2, 13, 4)
            b.dot("#ffffff", (12, 3))
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="bestiary-"))
    print(out)
    sheet = Image.new("RGBA", (112, 32), "#192b2e")
    for row, doc in enumerate((variants(), ranks())):
        doc.save(out / doc.clip, sheets=(doc.count, 1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot) == (8, 8)
        file = doc.clip+".png"
        with Image.open(dest / file) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [16*i, 0, 16, 16]
            assert image.crop((16*i, 0, 16*i+16, 16)).tobytes() == doc.flatten(i).tobytes()
        sheet.alpha_composite(image, (0, row*16))
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    for scale in (1, 2, 6):
        sheet.resize((sheet.width*scale, sheet.height*scale), Image.Resampling.NEAREST).save(out / f"sheet-{scale}.png")
    ImageOps.grayscale(Image.open(out / "sheet-6.png")).save(out / "value.png")
    print("12,288 decoded RGBA bytes")


if __name__ == "__main__":
    main()
