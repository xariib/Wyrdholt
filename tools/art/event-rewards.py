"""Daily Chest and Elder Sparks, hand-drawn on a native Wet Pixels grid.

python -B tools/art/event-rewards.py [--ship | --check] [--proof PATH]
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/rewards"
DARK, LEATHER, BRONZE, GILT, LIT = "#101724", "#643138", "#aa5a32", "#f3a43c", "#ffe29a"


def spark():
    d = Drawing(16, 16, pivot=(8, 8), clip="elder-spark")
    b = d.cel()
    # A white-hot heart with an ochre corona and two stray cinders.
    b.poly("#b54230", (8, 0), (12, 6), (15, 7), (15, 9), (12, 10), (8, 15),
           (6, 11), (0, 9), (0, 7), (5, 6))
    b.poly("#ff8c35", (8, 0), (11, 6), (15, 7), (11, 9), (8, 15), (5, 9), (1, 8), (6, 5))
    b.poly("#ffda52", (8, 2), (10, 6), (14, 7), (10, 9), (8, 13), (6, 9), (2, 8), (6, 6))
    b.poly("#fffad8", (8, 4), (9, 7), (12, 7), (9, 8), (8, 11), (7, 8), (5, 8), (7, 7))
    b.dot(GILT, (13, 1), (12, 3), (2, 13), (4, 12))
    b.dot(LIT, (12, 2), (3, 12))
    return d


def scrap():
    d = Drawing(16, 16, pivot=(8, 8), clip="scrap")
    b = d.cel()
    # A broken iron blade still in its worn crossguard.
    b.line(LEATHER, (2, 13), (6, 9), width=3)
    b.line(BRONZE, (2, 12), (5, 9))
    b.line(GILT, (1, 12), (3, 14), width=2)
    b.poly("#637891", (4, 8), (7, 4), (7, 7), (11, 7), (7, 11))
    b.line("#c5dfe6", (4, 8), (7, 5))
    b.poly("#7b8fa6", (9, 3), (14, 1), (13, 5), (10, 4), (9, 5))
    b.line("#d7f0ed", (9, 3), (14, 1))
    b.line(BRONZE, (2, 7), (8, 13), width=2)
    b.line(GILT, (2, 6), (9, 13))
    b.dot(LIT, (3, 7), (8, 12), (1, 12))
    return d


def chest():
    d = Drawing(22, 22, count=8, ms=90, pivot=(11, 20), clip="chest", loop=False)
    d.add_layer("light")
    for i, lift in enumerate((0, 0, 1, 4, 6, 6, 5, 5)):
        b = d.cel("ink", i)
        # Cast shadow, hinged oak lid and Baltic-green binding.
        b.ellipse(DARK, 1, 17, 20, 20)
        y = 6 - lift
        b.poly(DARK, (1, 12), (1, y+3), (4, y), (17, y), (20, y+3), (20, 12))
        b.rect("#175363", 2, y+3, 19, 11)
        b.rect("#26918b", 3, y+2, 18, y+4)
        b.rect("#83dec1", 5, y+1, 16, y+2)
        b.line("#bdddbc", (6, y+1), (10, y+1))
        b.line("#1d6264", (14, y+4), (19, y+4))
        b.dot("#b3efc1", (8, y+3), (9, y+3))
        for x in (4, 16):
            b.rect(LEATHER, x-1, y+2, x+2, y+5)
            b.rect(GILT, x, y+1, x+1, y+5)
            b.line(LIT, (x, y+2), (x, y+4))
        b.line(BRONZE, (2, y+5), (19, y+5))
        if lift:
            b.rect(LEATHER, 2, y+6, 19, 12)
            b.rect(BRONZE, 4, y+6, 17, 11)
            # Treasure spreads as the lid pitches back.
            if lift >= 4:
                for x, top in ((3, 10), (6, 9), (9, 7), (12, 8), (15, 10)):
                    b.rect(GILT, x, top, x+3, 11)
                    b.line(LIT, (x, top), (x+2, top))
                b.dot(BRONZE, (7, 11), (11, 10), (16, 11))
                b.dot("#fff7c0", (8, 10), (13, 9))
                b.line("#be4c46", (16, 10), (17, 9))
                b.dot("#ffb484", (16, 9))
            if i in (3, 4, 5):
                b.rect(LIT, 4, 9, 17, 11)
                b.rect("#fff7c0", 8, 8, 13, 11)
        b.rect(DARK, 1, 12, 20, 18)
        b.rect("#164856", 2, 13, 19, 17)
        b.line("#2e9387", (3, 15), (18, 15))
        b.line(BRONZE, (2, 18), (19, 18))
        for x in (3, 17):
            b.rect(LEATHER, x-1, 13, x+2, 19)
            b.rect(BRONZE, x, 13, x+1, 18)
            b.line(GILT, (x, 13), (x, 16))
            b.dot(LIT, (x, 14), (x, 17))
        b.line(GILT, (2, 12), (19, 12))
        b.line(LIT, (2, 12), (6, 12))
        b.rect(LEATHER, 8, 11, 13, 16)
        b.rect(GILT, 9, 11, 12, 15)
        b.rect(LIT, 9, 11, 12, 12)
        b.rect(DARK if i == 0 else "#fffcc9", 10, 12, 11, 14)
        b.dot("#f1c472", (9, 14), (12, 13))
        b.line("#714139", (5, 18), (16, 18))
        b.line("#347f82", (6, 17), (8, 17))
    # The glints are baked only once, without a runtime particle emitter.
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<8; i++) {
  const f = createFrame(22,22);
  for (const [x,y,t] of [[11,12,1],[10,7,4],[4,6,5],[17,4,6]]) {
    const r = [1,3,1][i-t+1] ?? 0;
    if (r && i) sparkle(painterFor(f), x, y, r, hex("#fffde2"), hex("#ffd65e"), 0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    size = 22 * 22 * 4
    for i in range(d.count):
        d.cel("light", i).image.frombytes(rgba[i*size:(i+1)*size])
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="rewards-"))
    print(out)
    size = 0
    chest_doc = chest()
    for doc in (chest_doc, spark(), scrap()):
        doc.save(out / doc.clip, sheets=(doc.count, 1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        file = doc.clip+".png"
        with Image.open(dest / file) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*i, 0, doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*4, image.height*4), Image.Resampling.NEAREST).save(out / file)
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    frames = []
    for i in range(1, chest_doc.count):
        screen = Image.new("RGBA", (22, 22), "#182932")
        screen.alpha_composite(chest_doc.flatten(i))
        frames.append(screen.resize((44, 44), Image.Resampling.NEAREST))
    frames[0].save(out / "opening.webp", save_all=True, append_images=frames[1:],
                   duration=[450, 90, 90, 90, 90, 90, 900], lossless=True, loop=0)
    ImageOps.grayscale(Image.open(out / "chest.png")).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
