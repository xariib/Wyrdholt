"""The Grand Library. Author the candlelit reading desk and 20 illuminated initials.

python -B tools/art/library.py [--ship | --check] [--proof PATH]
"""
import argparse
import random
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/library"
NEAREST = Image.Resampling.NEAREST


def archive():
    d = Drawing(224, 44, pivot=(112, 22), clip="archive")
    b = d.cel()
    b.rect("#101a28", 0, 0, 223, 43)
    rng = random.Random(217)
    # Oak shelves and tarnished brass bindings.
    for x in range(-12, 228, 32):
        for y in (5, 17, 29):
            u = x+4
            while u < x+30:
                w, h = rng.randint(1, 3), rng.randint(5, 10)
                hue = rng.choice(["#513841", "#73503b", "#384e58", "#385252", "#532837"])
                b.rect(hue, u, y-h, u+w-1, y)
                b.dot("#b97949", (u, y-h+1), (u, y-2))
                u += w+1
            b.rect("#422c31", x, y, x+32, y+1)
            b.line("#805144", (x+2, y), (x+31, y))
        b.rect("#221c29", x, 0, x+3, 32)
        b.line("#71443b", (x, 0), (x, 32))
        b.dot("#efae6e", (x, 3), (x, 23))
    # Snowlit arched window behind the lectern.
    d.add_layer("window")
    b = d.cel("window")
    b.rect("#1c2131", 125, 0, 169, 31)
    b.poly("#445476", (129, 27), (129, 9), (139, 0), (155, 0), (165, 9), (165, 27))
    b.ellipse("#848aa8", 148, 1, 159, 12)
    b.ellipse("#d0cfc7", 150, 2, 158, 10)
    for x, y in ((134, 9), (140, 3), (152, 15), (160, 11), (143, 13), (156, 17)):
        b.dot("#99c3ca", (x, y))
    b.poly("#2d4056", (129, 16), (133, 18), (149, 8), (154, 16), (158, 11),
           (165, 18), (165, 30), (129, 30))
    b.poly("#627096", (140, 14), (149, 8), (151, 14), (148, 11), (146, 14), (146, 11))
    for x in range(129, 166, 3):
        top = rng.randint(14, 21)
        b.poly("#152738", (x-2, 27), (x, top), (x+2, 27))
    for x in (129, 140, 147, 161, 165):
        b.rect("#1c2330", x, 0, x+1, 28)
        b.line("#40505a", (x+2, 5), (x+2, 26))
    for y in (12, 21):
        b.rect("#1b2233", 128, y, 165, y+1)
    for x in (126, 166):
        b.line("#95654e", (x, 0), (x, 26))
        b.line("#b8976a", (x+1, 12), (x+1, 20))
    # The upper plane catches reflected firelight.
    d.add_layer("desk")
    b = d.cel("desk")
    b.rect("#362333", 0, 31, 223, 43)
    for y, w, color in [(32, 54, "#63333a"), (34, 41, "#954c38"), (36, 36, "#c77644"),
                        (38, 46, "#784038"), (40, 59, "#4e3233")]:
        b.line(color, (162-w, y), (162+w, y))
        b.line(color, (162-w+3, y+1), (162+w-3, y+1))
    b.line("#996447", (0, 42), (223, 42))
    b.line("#52323b", (3, 43), (222, 43))
    for x, y, w in [(190, 33, 17), (186, 28, 19), (190, 23, 16)]:
        b.rect("#391e29", x, y-4, x+w, y)
        b.rect("#a9784b", x+2, y-3, x+w-1, y-1)
        b.line("#ecc483", (x+2, y-3), (x+w-5, y-3))
    d.add_layer("book")
    b = d.cel("book")
    for side in (-1, 1):
        def q(x, y):
            return (143 + side*x, y)
        b.poly("#331e28", q(0, 38), q(22, 38), q(17, 25), q(2, 25))
        b.poly("#a56338", q(0, 36), q(20, 36), q(15, 23), q(1, 24))
        b.poly("#d78b50", q(1, 34), q(18, 33), q(14, 22), q(1, 25))
        b.poly("#f1c57b", q(0, 34), q(1, 23), q(6, 21), q(14, 22), q(17, 31), q(5, 32))
        b.line("#fff1b1", q(1, 24), q(7, 21), q(14, 22), q(17, 31))
        b.line("#ffdc8a", q(2, 35), q(19, 34))
        for y in (24, 26, 28, 30):
            b.line("#bf7d4d", q(3, y+1), q(rng.randint(9, 14), y))
    b.line("#ca9f68", (143, 25), (143, 33))
    b.line("#8c2235", (140, 28), (138, 38), (138, 41), width=2)
    b.dot("#f5b253", (137, 40), (138, 39))
    # Scroll, brass candlestick and pools of cooled wax.
    b.rect("#662d2b", 167, 32, 178, 34)
    b.line("#eca254", (168, 32), (178, 32))
    b.rect("#b27542", 171, 27, 174, 32)
    b.rect("#482835", 168, 25, 177, 27)
    b.line("#ffcf66", (169, 25), (176, 25))
    b.rect("#cc793f", 171, 14, 174, 24)
    b.rect("#ffe38d", 171, 14, 172, 23)
    b.rect("#f29c54", 175, 16, 175, 20)
    b.dot("#ffe593", (170, 15), (170, 16), (175, 21))
    b.line("#57232a", (173, 15), (173, 12))
    b.line("#643043", (164, 38), (184, 37), width=3)
    b.line("#ffcf83", (164, 37), (184, 36), width=2)
    b.dot("#9a413b", (171, 37), (171, 38), (171, 39), (185, 37))
    return d


def candle():
    d = Drawing(20, 16, count=10, ms=120, pivot=(10, 14), clip="candle")
    for i, (dx, h) in enumerate([(0, 6), (-1, 8), (-1, 7), (0, 7), (1, 5), (2, 7),
                                 (2, 8), (1, 7), (1, 6), (0, 5)]):
        b = d.cel("ink", i)
        b.poly("#e45d25", (10+dx, 13-h), (12, 11), (11, 13), (9, 13), (8, 11))
        b.poly("#ffb93d", (10+dx, 14-h), (11, 10), (11, 12), (9, 13), (9, 10))
        b.line("#fff6b8", (10, 12), (10, 10))
        if i in (0, 1, 2, 7, 8, 9):
            b.dot("#ffd473", (12+(i//3), (2-i)%10+1))
    return d


def icons():
    """Five library, three combat, three survival, four economy and five UI signs."""
    d = Drawing(16, 16, count=20, pivot=(8, 8), clip="initials", loop=False)
    dark, ink, wood, gilt, sun = "#111828", "#422836", "#aa6442", "#e4a857", "#ffedac"
    steel, shine, moon = "#68719a", "#a9cad3", "#f0fbff"
    lake, mint, bud = "#217e86", "#6edbba", "#c5ffcf"
    ruby, rose, pink = "#9c3045", "#f06253", "#ff9885"
    purple, iris = "#774e9a", "#d0a8fb"

    def coin(b, x, y):
        b.ellipse(wood, x, y, x+8, y+8)
        b.ellipse(gilt, x+1, y+1, x+7, y+7)
        b.ellipse(wood, x+2, y+2, x+6, y+6)
        b.rect(gilt, x+3, y+3, x+4, y+5)
        b.line(sun, (x+1, y+3), (x+3, y+1))
        b.dot(sun, (x+5, y+1))

    def star(b, x, y):
        b.line(sun, (x, y-2), (x, y+2))
        b.line(sun, (x-1, y), (x+1, y))
        b.dot(moon, (x, y))

    # Speed, cost and queue.
    b = d.cel("ink", 0)
    b.line(gilt, (3, 3), (11, 12))
    b.line(gilt, (12, 3), (4, 12))
    b.poly(mint, (5, 4), (10, 4), (8, 7), (7, 7))
    b.poly(mint, (5, 12), (7, 10), (8, 10), (10, 12))
    b.dot(bud, (7, 5), (8, 8), (6, 11))
    for y in (1, 13):
        b.rect(wood, 2, y, 13, y+1)
        b.line(sun, (3, y), (11, y))
    b = d.cel("ink", 1)
    coin(b, 5, 1)
    b.line(mint, (4, 6), (4, 12), width=2)
    b.poly(mint, (1, 11), (8, 11), (5, 14), (4, 14))
    b.line(bud, (4, 7), (4, 11))
    b = d.cel("ink", 2)
    for x, y, c in ((1, 11, ruby), (4, 7, lake), (2, 3, purple)):
        b.rect(c, x, y-1, x+10, y+2)
        b.line(sun, (x+2, y), (x+10, y))
        b.line(gilt, (x+2, y+1), (x+9, y+1))
        b.dot(moon, (x, y))
    # A quill in blue ink, a sealed manuscript.
    b = d.cel("ink", 3)
    b.poly(lake, (3, 12), (7, 3), (14, 1), (12, 7))
    b.poly(mint, (5, 9), (7, 3), (14, 1), (9, 6))
    b.line(bud, (5, 10), (13, 2))
    b.line(gilt, (2, 13), (6, 9))
    b.rect(steel, 8, 11, 14, 14)
    b.line(shine, (9, 10), (13, 10))
    b.line(purple, (10, 13), (13, 13))
    b = d.cel("ink", 4)
    b.rect(wood, 3, 2, 12, 13)
    b.rect(sun, 4, 3, 11, 12)
    for y in (2, 12):
        b.rect(gilt, 2, y, 13, y+1)
        b.dot(sun, (2, y), (12, y))
    for y in (5, 7):
        b.line(wood, (5, y), (10, y))
    b.poly(ruby, (9, 10), (13, 10), (14, 15), (11, 13), (9, 15))
    b.ellipse(rose, 9, 8, 13, 12)
    b.dot(pink, (10, 9), (11, 10))
    # Blade, swift wing and target.
    b = d.cel("ink", 5)
    b.poly(steel, (4, 9), (10, 3), (14, 1), (13, 6), (7, 12))
    b.line(shine, (5, 9), (12, 2), width=2)
    b.line(moon, (6, 8), (13, 1))
    b.line(wood, (2, 13), (5, 10), width=2)
    b.line(gilt, (2, 8), (7, 13), width=2)
    b.dot(sun, (3, 9), (1, 14), (6, 12))
    b = d.cel("ink", 6)
    for i, c in enumerate([moon, shine, steel]):
        b.poly(c, (2, 7+i*2), (14-i*2, 1+i*3), (12-i*2, 5+i*3), (4, 10+i*2))
    b.line(gilt, (1, 13), (5, 9), (7, 9), width=2)
    b.dot(sun, (4, 10), (5, 11))
    b = d.cel("ink", 7)
    for k, c in enumerate((ruby, sun, rose)):
        b.ellipse(c, 1+k*2, 3+k*2, 13-k*2, 15-k*2)
    b.line(dark, (7, 10), (13, 4), width=2)
    b.line(moon, (7, 9), (14, 2))
    b.poly(gilt, (10, 2), (13, 0), (12, 3), (15, 2), (14, 5), (10, 5))
    # Heartstone, riveted blue shield and healing draught.
    b = d.cel("ink", 8)
    b.poly(ruby, (1, 4), (4, 2), (7, 4), (10, 2), (14, 4), (14, 8), (8, 14), (1, 8))
    b.poly(rose, (1, 5), (4, 2), (8, 6), (11, 2), (13, 6), (7, 12), (2, 8))
    b.line(pink, (2, 6), (4, 4), (5, 5))
    b.dot(sun, (4, 4), (11, 4))
    b = d.cel("ink", 9)
    for k, c in enumerate((gilt, steel, "#394f7b")):
        b.poly(c, (1+k, 3+k), (8, 1+k), (14-k, 3+k), (14-k, 9), (8, 15-k), (1+k, 9))
    b.line(sun, (2, 3), (7, 1))
    b.line(shine, (4, 6), (7, 5), (7, 11))
    b.line(shine, (10, 5), (10, 8))
    b = d.cel("ink", 10)
    b.ellipse(shine, 2, 5, 13, 14)
    b.ellipse(lake, 3, 6, 12, 13)
    b.ellipse(mint, 4, 8, 10, 12)
    b.rect(steel, 6, 2, 9, 6)
    b.rect(wood, 5, 1, 10, 3)
    b.line(gilt, (6, 1), (9, 1))
    b.line(moon, (4, 8), (5, 7))
    b.dot(bud, (6, 9), (9, 11))
    # A summit, a master sigil, lens and anvil.
    b = d.cel("ink", 11)
    b.poly(steel, (0, 13), (6, 4), (10, 10), (12, 8), (15, 13))
    b.poly(shine, (0, 13), (6, 4), (4, 10))
    b.poly(moon, (3, 8), (6, 4), (7, 8), (5, 7))
    b.line(gilt, (6, 1), (6, 4))
    b.poly(rose, (7, 1), (12, 2), (7, 4))
    b = d.cel("ink", 12)
    b.poly(gilt, (8, 0), (13, 7), (8, 13), (3, 7))
    b.poly(purple, (8, 2), (11, 7), (8, 10), (5, 7))
    star(b, 8, 6)
    for x, side in ((1, 1), (14, -1)):
        b.line(gilt, (x, 7), (x+side, 11), (x+side*5, 14))
        b.dot(sun, (x+side*2, 10), (x+side, 13))
    b = d.cel("ink", 13)
    b.line(wood, (9, 9), (13, 13), width=3)
    b.ellipse(gilt, 1, 1, 11, 11)
    b.ellipse(lake, 2, 2, 10, 10)
    b.line(mint, (3, 5), (5, 3))
    star(b, 7, 6)
    b = d.cel("ink", 14)
    b.poly(steel, (0, 5), (14, 5), (13, 9), (10, 10), (14, 14), (3, 14), (7, 10), (2, 8))
    b.line(shine, (0, 5), (14, 5))
    b.line(moon, (2, 6), (5, 6))
    b.line(shine, (4, 13), (12, 13))
    star(b, 7, 2)
    b.dot(gilt, (2, 2), (13, 1))
    b = d.cel("ink", 15)
    coin(b, 1, 5)
    coin(b, 6, 2)
    # Waystone and phial of Aether Dust.
    b = d.cel("ink", 16)
    b.poly(lake, (2, 13), (4, 3), (10, 1), (13, 5), (13, 13))
    b.line(shine, (2, 12), (4, 3), (10, 1))
    b.line(mint, (7, 11), (7, 5), (10, 7), (7, 9))
    b.line(bud, (6, 6), (7, 5))
    b.line(steel, (4, 13), (12, 13))
    b = d.cel("ink", 17)
    b.poly(purple, (3, 6), (6, 4), (9, 4), (12, 7), (12, 13), (3, 13))
    b.rect(iris, 4, 10, 11, 13)
    b.line(shine, (2, 7), (2, 13), (4, 14), (11, 14), (13, 13), (13, 7))
    b.rect(gilt, 5, 2, 10, 4)
    star(b, 7, 9)
    b.dot(moon, (13, 3), (4, 6), (10, 11))
    b = d.cel("ink", 18)
    b.ellipse(shine, 4, 1, 11, 10)
    b.ellipse(dark, 6, 3, 9, 8)
    b.rect(wood, 2, 6, 13, 14)
    b.rect(gilt, 3, 7, 12, 12)
    b.rect(ink, 7, 9, 8, 12)
    b.dot(sun, (4, 8), (11, 8))
    b = d.cel("ink", 19)
    b.poly(gilt, (7, 0), (10, 5), (15, 5), (11, 9), (13, 15), (7, 12), (2, 15),
           (4, 9), (0, 5), (5, 5))
    b.poly(sun, (7, 2), (8, 7), (4, 9), (2, 6), (6, 6))
    return d


def bright():
    """A pair of PixelFX glints for a newly completed level."""
    d = Drawing(20, 20, count=12, ms=100, pivot=(10, 10), clip="bright")
    script = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<12; i++) {
  const frame = createFrame(20,20);
  for (const [x,y,t] of [[15,5,0],[4,14,3],[8,4,5]]) {
    const r = [0,1,2,3,2,1,0][i-t] ?? 0;
    sparkle(painterFor(frame), x, y, r, hex("#fff7be"), hex("#ffd067"), 0);
  }
  process.stdout.write(new Uint8Array(frame.color.buffer));
}"""
    data = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=ROOT)
    size = d.width*d.height*4
    for i in range(d.count):
        d.cel("ink", i).image.frombytes(data[i*size:(i+1)*size])
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="library-"))
    print(out)
    size = 0
    docs = archive(), candle(), icons(), bright()
    for doc in docs:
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
        image.resize((image.width*2, image.height*2), NEAREST).save(out / file)
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    room, flame, symbols, stars = docs
    frames = []
    for i in range(12):
        frame = room.flatten()
        frame.alpha_composite(flame.flatten(i%10), (163, 0))
        frame.alpha_composite(symbols.flatten(2), (32, 12))
        frame.alpha_composite(stars.flatten(i), (30, 10))
        frames.append(frame.resize((448, 88), NEAREST))
    sheet = Image.new("RGBA", (448, 88*12))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (0, i*88))
    sheet.save(out / "motion.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
