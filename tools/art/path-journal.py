"""Wet Pixels and PixelFX. Hand-bound Challenge Journal and enamel medals.

python -B tools/art/path-journal.py [--ship | --check] [--proof PATH]
"""
import argparse
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/four-paths"
INK, LEATHER, UMBER, BRASS, GOLD, CREAM = "#0e1520", "#532837", "#88462f", "#c98037", "#ffc558", "#fff4ba"
IRON, PLATE, EDGE = "#39495a", "#748e9c", "#c3e3ed"
PINE, MOSS, LEAF = "#195153", "#55a765", "#bfeb80"


def book():
    d = Drawing(192, 32, clip="journal", pivot=(96, 16))
    b = d.cel()
    b.rect(INK, 0, 0, 191, 31)
    for y in range(0, 32, 8):
        b.rect("#251b25", 0, y, 191, y+6)
        b.line("#432930", (0, y), (191, y))
        for x in range(-23 + y, 192, 29):
            b.line("#392327", (x, y+3), (x+5, y+3), (x+6, y+2), (x+15, y+2))
            b.line("#492a2b", (x+8, y+4), (x+14, y+4))
            b.dot("#5a342e", (x+3, y+1), (x+17, y+5))
    for x in (4, 17, 61, 131, 175, 188):
        b.rect(INK, x-2, 0, x+2, 31)
        b.rect("#493334", x-1, 0, x+1, 31)
        for y in (4, 26):
            b.rect(INK, x-3, y-2, x+3, y+2)
            b.rect(UMBER, x-2, y-1, x+2, y+1)
            b.line(BRASS, (x-2, y-1), (x+1, y-1))
            b.dot(GOLD, (x, y))
    # Heavy stitched oxblood cover and doubled pages with a shaded centre fold.
    b.poly(INK, (65, 5), (92, 3), (106, 4), (122, 5), (126, 28), (98, 30), (64, 29))
    b.poly(LEATHER, (66, 4), (92, 2), (105, 2), (121, 3), (125, 27), (96, 29), (65, 27))
    b.line(UMBER, (66, 7), (65, 26), (95, 28), (124, 26), (122, 15))
    b.line(BRASS, (69, 5), (67, 25), (96, 27), (122, 25))
    b.line("#dda34e", (68, 23), (68, 25), (72, 25))
    b.line("#dda34e", (120, 25), (122, 25), (122, 23))
    for x in (68, 119):
        for y in (7, 12, 17, 22):
            b.dot(GOLD, (x, y))
    for side in (-1, 1):
        x = lambda u: 95 + side*u
        b.poly("#a77443", (95, 6), (x(10), 3), (x(23), 5), (x(25), 24), (x(9), 23), (95, 27))
        b.poly("#d8ad67", (95, 5), (x(11), 2), (x(22), 4), (x(24), 22), (x(10), 21), (95, 25))
        b.poly("#ffe59e", (x(2), 5), (x(11), 2), (x(21), 4), (x(22), 20), (x(9), 20), (x(2), 23))
        b.line(CREAM, (x(2), 5), (x(10), 2), (x(21), 4))
        b.line("#be8853", (x(1), 6), (x(1), 23))
        b.line("#976546", (95, 6), (95, 23))
    # Miniature bird's-eye map. Greenfold peaks, river crossing, standing stones.
    b.line("#459ab0", (79, 3), (82, 6), (82, 9), (85, 10), (86, 13), (89, 15), (88, 21), width=2)
    b.line("#90ddca", (81, 7), (81, 9), (84, 11), (85, 14), (88, 15))
    for x, y in ((75, 12), (78, 10), (79, 13), (82, 18), (85, 16)):
        b.rect(UMBER, x, y, x, y+2)
        b.poly(PINE, (x-2, y), (x, y-4), (x+2, y))
        b.line(MOSS, (x-1, y-1), (x, y-4))
    b.line(UMBER, (85, 11), (89, 9), width=2)
    b.line(BRASS, (85, 10), (89, 8))
    b.line(LEATHER, (90, 7), (92, 9))
    b.line(LEATHER, (90, 9), (92, 7))
    for x, y in ((76, 17), (78, 18), (80, 16), (81, 14), (83, 13), (85, 12), (90, 10)):
        b.dot(UMBER, (x, y))
    # A red ribbon and a feather laid across the open ledger.
    b.poly("#a8313f", (91, 20), (94, 21), (94, 31), (92, 29), (90, 31))
    b.line("#fb7953", (91, 21), (90, 29))
    for y, length in ((7, 10), (9, 13), (11, 8), (13, 12), (15, 5), (17, 8)):
        b.line("#ae6d42", (99, y+1), (103, y), (99+length, y))
    b.poly(PINE, (110, 22), (114, 13), (125, 4), (129, 2), (127, 9), (121, 16), (115, 17))
    b.poly("#357785", (112, 19), (115, 11), (122, 6), (129, 2), (126, 9))
    b.line("#8ad8bf", (113, 15), (116, 10), (122, 6), (129, 2))
    b.line(INK, (113, 15), (116, 14))
    b.line(INK, (120, 14), (124, 13))
    b.line(UMBER, (106, 26), (121, 11), (129, 2))
    b.line(GOLD, (107, 24), (121, 10), (128, 2))
    b.line(CREAM, (119, 12), (123, 8))
    b.dot(INK, (106, 25), (107, 23))
    return d


def ink():
    d = Drawing(24, 20, count=12, ms=170, clip="trace", pivot=(6, 15))
    d.add_layer("stars")
    points = ((6, 15), (8, 16), (10, 14), (11, 12), (13, 11), (15, 10), (20, 8), (21, 6))
    for i in range(d.count):
        b = d.cel("ink", i)
        for j, (x, y) in enumerate(points):
            age = i-j
            if 0 <= age < 6:
                b.dot(("#b62f21", "#d43d27", "#c42a20", UMBER, UMBER, UMBER)[age], (x, y))
                if age < 3:
                    b.dot(CREAM, (x-1, y))
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<12; i++) {
  const f=createFrame(24,20);
  for (const [x,y,t] of [[6,15,1],[13,11,5],[21,6,9]]) {
    const r=[1, t===9 ? 3 : 2,1][i-t+1] ?? 0;
    if (r) sparkle(painterFor(f),x,y,r,hex("#fffffc"),hex("#fb8509"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    length = d.width*d.height*4
    for i in range(d.count):
        d.cel("stars", i).image.frombytes(rgba[i*length:(i+1)*length])
    return d


def medals():
    d = Drawing(20, 20, count=28, clip="medals", pivot=(10, 10))
    # Cloth tails contrast against bronze, silver, gold and the two magical metals.
    for i, (body, edge, ribbon) in enumerate(((BRASS, GOLD, "#275651"), (PLATE, EDGE, "#344989"),
                                             (GOLD, CREAM, "#a42c39"), ("#c475da", "#ffd0f7", "#622058"),
                                             ("#49d6c6", "#d0ffda", "#347f68"))):
        b = d.cel("ink", i)
        b.poly(INK, (5, 6), (14, 6), (17, 19), (13, 17), (11, 19), (10, 14),
               (8, 19), (6, 17), (2, 19))
        b.poly(ribbon, (5, 9), (14, 9), (16, 18), (13, 16), (12, 18), (10, 12),
               (7, 18), (6, 16), (3, 18))
        b.line(body, (6, 12), (4, 16))
        b.line(body, (13, 12), (15, 16))
        if i >= 2:
            for x1, x2 in ((0, 4), (19, 15)):
                b.poly(body, (x1, 3), (x2, 6), (x2, 11), (x1, 10), (x2, 9), (x1, 7))
                b.line(edge, (x1, 3), (x2, 6))
        b.ellipse(INK, 2, 0, 17, 15)
        b.ellipse(body, 3, 1, 16, 14)
        b.ellipse(INK, 5, 3, 14, 12)
        b.line(edge, (4, 6), (5, 4), (7, 2), (11, 2))
        b.dot(edge, (12, 13), (13, 12), (16, 8))
    b = d.cel("ink", 0)
    b.line(GOLD, (9, 11), (9, 5), (7, 7))
    b.line(BRASS, (8, 11), (11, 11))
    b = d.cel("ink", 1)
    b.line(EDGE, (6, 7), (9, 10), (13, 6), width=2)
    b = d.cel("ink", 2)
    b.poly(GOLD, (6, 6), (8, 8), (9, 5), (11, 8), (13, 6), (12, 10), (7, 10))
    b.line(CREAM, (8, 9), (11, 9))
    b = d.cel("ink", 3)
    b.poly("#f987ed", (5, 8), (9, 5), (14, 8), (9, 10))
    b.rect(LEATHER, 9, 6, 10, 9)
    b.dot(CREAM, (8, 6))
    b = d.cel("ink", 4)
    b.poly("#5cebd0", (5, 8), (8, 7), (10, 4), (11, 7), (14, 8), (11, 9), (10, 12), (8, 9))
    b.line("#efffdb", (10, 6), (10, 10))
    # A small travelling ledger for the button that opens the Journal.
    b = d.cel("ink", 5)
    b.rect(INK, 2, 1, 17, 18)
    b.rect(LEATHER, 3, 2, 16, 17)
    b.rect(BRASS, 4, 2, 14, 15)
    b.rect(PINE, 5, 3, 13, 14)
    b.line(CREAM, (4, 2), (14, 2))
    b.line(GOLD, (4, 4), (4, 14))
    b.line(GOLD, (4, 16), (15, 16))
    b.line(CREAM, (5, 17), (16, 17))
    b.line("#eb4736", (11, 15), (11, 19), width=2)
    b.line(GOLD, (6, 8), (9, 5), (12, 8), (9, 11), (6, 8))
    b.dot(CREAM, (9, 8), (10, 8))
    # Crossed blades for ten victories, a field standard for fifty.
    b = d.cel("ink", 6)
    for left, right, direction in ((2, 16, 1), (17, 3, -1)):
        b.line(LEATHER, (left, 17), (left+direction*4, 13), width=3)
        b.line(BRASS, (left, 17), (left+direction*4, 13))
        b.line(IRON, (left+direction*4, 13), (right, 2), width=4)
        b.line(PLATE, (left+direction*4, 13), (right, 2), width=3)
        b.line(EDGE, (left+direction*3, 12), (right, 1))
        b.line(GOLD, (left, 10), (left+direction*7, 17), width=2)
        b.dot(CREAM, (right, 1), (left, 10), (left, 17))
    b = d.cel("ink", 7)
    b.rect(LEATHER, 3, 2, 5, 19)
    b.line(GOLD, (4, 1), (4, 18))
    b.poly("#9b2341", (6, 3), (13, 3), (17, 5), (14, 9), (18, 14), (11, 12), (6, 14))
    b.line("#e24a4b", (6, 4), (11, 3), (17, 5))
    b.line(GOLD, (6, 13), (10, 11), (17, 13))
    b.line(CREAM, (8, 8), (10, 6), (12, 8), (10, 10), (8, 8))
    b.ellipse(BRASS, 2, 0, 6, 3)
    b.dot(CREAM, (3, 1), (4, 1))
    # The trail. Wolf and boar badges show the teeth used by each guardian.
    b = d.cel("ink", 8)
    b.poly(PLATE, (1, 1), (7, 5), (12, 5), (18, 1), (16, 10), (18, 12),
           (13, 14), (10, 18), (6, 14), (1, 12), (3, 10))
    b.poly(EDGE, (2, 2), (7, 7), (9, 15), (5, 12), (6, 12), (3, 8))
    b.poly(IRON, (12, 9), (17, 4), (15, 11), (12, 14), (10, 16))
    b.line(INK, (4, 8), (8, 11))
    b.line(INK, (15, 8), (11, 11))
    b.dot(GOLD, (6, 10), (13, 10))
    b.rect(INK, 8, 13, 11, 14)
    b.dot(CREAM, (7, 15), (12, 15))
    b = d.cel("ink", 9)
    b.poly(UMBER, (1, 4), (6, 5), (9, 1), (13, 5), (18, 4), (16, 10), (14, 17), (5, 17), (3, 10))
    b.line(BRASS, (5, 7), (9, 3), (11, 6))
    b.rect(LEATHER, 6, 11, 13, 16)
    b.rect("#df8064", 7, 12, 12, 15)
    b.dot(INK, (8, 14), (11, 14))
    b.dot(GOLD, (5, 9), (14, 9))
    for x, step in ((1, 1), (18, -1)):
        b.line(CREAM, (x, 10), (x+step, 14), (x+4*step, 15), width=2)
    b = d.cel("ink", 11)
    b.line(UMBER, (4, 17), (14, 3), width=3)
    b.line(GOLD, (3, 17), (13, 3))
    b.poly(PLATE, (6, 5), (13, 4), (17, 7), (18, 12), (13, 10), (9, 9), (7, 12), (4, 9))
    b.line(EDGE, (7, 5), (4, 10), (7, 12))
    b.line(EDGE, (15, 6), (17, 10))
    b.line("#e74c44", (11, 7), (13, 7))
    b = d.cel("ink", 10)
    b.poly(BRASS, (2, 10), (4, 5), (10, 3), (15, 5), (17, 10))
    b.poly(IRON, (5, 12), (6, 7), (10, 5), (14, 7), (15, 12))
    b.line(GOLD, (3, 9), (5, 5), (10, 4), (15, 6))
    b.rect(PLATE, 3, 10, 5, 14)
    b.rect(PLATE, 14, 10, 16, 14)
    for x, y in ((1, 15), (9, 14), (5, 17), (13, 17)):
        b.line("#57cbd9", (x, y), (x+2, y-1), (x+5, y))
        b.dot(EDGE, (x+1, y))
    b = d.cel("ink", 12)
    b.poly(PLATE, (4, 6), (10, 2), (15, 6), (16, 15), (11, 18), (11, 13), (8, 13), (8, 18), (3, 15))
    b.rect(IRON, 5, 8, 14, 10)
    b.line(EDGE, (4, 7), (5, 5), (9, 3))
    b.line(BRASS, (9, 3), (9, 13), width=2)
    b.dot(GOLD, (9, 4), (10, 6), (6, 9), (13, 9))
    b.line("#c83543", (10, 2), (13, 1), (16, 3), width=2)
    # Rampart standards gain a new chevron for every ten waves survived.
    for n in range(5):
        b = d.cel("ink", 13+n)
        fill = (IRON, "#2c647c", PINE, "#812f4f", "#65449a")[n]
        b.poly(BRASS, (3, 2), (16, 2), (16, 13), (10, 18), (3, 13))
        b.poly(fill, (4, 3), (15, 3), (15, 12), (10, 16), (4, 12))
        for i in range(n+1):
            y = 11 - 2*i
            b.line(CREAM if i == n else GOLD, (6, y), (10, y+2), (13, y))
        b.line(GOLD, (3, 4), (3, 12), (9, 17))
        b.dot(CREAM, (4, 2), (15, 2))
    # Smithing paths. Anvil, open furnace, casting cup, dual standards and gear chest.
    b = d.cel("ink", 18)
    b.poly(PLATE, (0, 5), (18, 5), (18, 9), (14, 9), (13, 13), (16, 16),
           (3, 16), (6, 13), (6, 10))
    b.line(EDGE, (0, 5), (18, 5), width=2)
    b.line(IRON, (4, 8), (15, 8), (12, 13), (8, 13), width=2)
    b.line(BRASS, (5, 16), (15, 16))
    b.dot(GOLD, (9, 10), (11, 10), (10, 11))
    b = d.cel("ink", 19)
    b.poly(UMBER, (2, 17), (4, 8), (7, 6), (7, 1), (13, 1), (13, 6), (16, 8), (18, 17))
    b.rect(PLATE, 6, 1, 14, 3)
    b.ellipse(LEATHER, 5, 7, 15, 17)
    b.poly("#fb5f27", (6, 15), (8, 10), (9, 12), (11, 7), (14, 15))
    b.poly(GOLD, (7, 15), (10, 11), (11, 13), (13, 10), (13, 15))
    b.line(CREAM, (9, 15), (11, 15))
    b.line(BRASS, (3, 17), (17, 17))
    b = d.cel("ink", 20)
    b.poly(PLATE, (1, 5), (11, 2), (15, 8), (8, 14), (4, 13))
    b.line(EDGE, (1, 5), (10, 2), (14, 6))
    b.poly("#f86223", (4, 6), (10, 4), (16, 8), (11, 7))
    b.line(GOLD, (5, 6), (10, 4), (16, 8), (16, 13))
    b.dot(CREAM, (7, 5), (16, 9), (16, 14))
    b.ellipse(BRASS, 9, 15, 19, 18)
    b.line(CREAM, (11, 16), (17, 16))
    b = d.cel("ink", 21)
    for x, y, color in ((1, 6, "#285590"), (8, 3, "#a33446")):
        b.poly(GOLD, (x, y), (x+10, y), (x+9, y+8), (x+5, y+12), (x+1, y+8))
        b.poly(color, (x+1, y+1), (x+9, y+1), (x+8, y+7), (x+5, y+10), (x+2, y+7))
        b.line(CREAM, (x+5, y+3), (x+5, y+7))
        b.line(CREAM, (x+3, y+5), (x+7, y+5))
    b = d.cel("ink", 22)
    b.rect(UMBER, 2, 7, 17, 16)
    b.rect(BRASS, 3, 4, 16, 9)
    b.line(GOLD, (4, 4), (15, 4))
    b.line(LEATHER, (2, 9), (17, 9))
    for x in (4, 14):
        b.line(GOLD, (x, 5), (x, 16), width=2)
    b.rect(GOLD, 8, 8, 11, 12)
    b.dot(INK, (9, 10), (9, 11))
    b.dot(CREAM, (10, 2), (9, 1), (8, 2), (9, 3))
    # Cursed Vault. A silenced bell, three winged minions and a blood moon.
    b = d.cel("ink", 23)
    b.poly(BRASS, (2, 15), (5, 11), (6, 5), (10, 2), (14, 5), (15, 11), (18, 15))
    b.line(GOLD, (5, 11), (7, 5), (10, 3))
    b.line(GOLD, (3, 14), (17, 14))
    b.ellipse(GOLD, 8, 15, 12, 18)
    b.line(LEATHER, (2, 3), (17, 18), width=4)
    b.line("#fb4958", (2, 2), (17, 17), width=2)
    b = d.cel("ink", 24)
    for x, y in ((4, 6), (15, 6), (10, 15)):
        b.poly("#9055b8", (x-4, y-3), (x, y-1), (x+4, y-3), (x+2, y+1), (x, y+3), (x-2, y+1))
        b.line("#deb6ff", (x-4, y-3), (x, y-1), (x+4, y-3))
        b.dot(GOLD, (x-1, y), (x+1, y))
    b = d.cel("ink", 25)
    b.ellipse("#aa2450", 2, 2, 17, 17)
    b.ellipse("#f3394b", 3, 2, 16, 15)
    b.ellipse("#5f1636", 7, 2, 17, 13)
    b.line("#ffaf6d", (4, 6), (4, 11), (6, 13))
    b.line(CREAM, (12, 1), (12, 8))
    b.line(GOLD, (9, 4), (15, 4))
    b.dot(CREAM, (12, 4), (18, 11), (4, 3))
    for n in (3, 4):
        b = d.cel("ink", 23+n)
        b.ellipse(IRON, 3, 3, 16, 16)
        b.ellipse(LEATHER, 5, 5, 14, 14)
        b.line(EDGE, (4, 8), (6, 5), (10, 4))
        b.ellipse(GOLD, 8, 7, 11, 10)
        b.rect(GOLD, 9, 9, 10, 12)
        for x, y in ((2, 9), (17, 9), (9, 2), (9, 17), (3, 3), (16, 16))[:3 if n == 3 else 6]:
            b.poly("#f23863", (x, y-2), (x+2, y), (x, y+2), (x-2, y))
            b.dot("#ffcbb4", (x, y-1))
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="journal-"))
    size = 0
    scene, animation = book(), ink()
    for doc in (scene, animation, medals()):
        doc.save(out / doc.clip, sheets=(doc.count, 1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        name = doc.clip+".png"
        with Image.open(dest / name) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*i, 0, doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*4, image.height*4), Image.Resampling.NEAREST).save(out / name)
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / name, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / name) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), name
    frames = []
    sheet = Image.new("RGBA", (256, 96))
    for i in range(animation.count):
        frame = scene.flatten(0)
        frame.alpha_composite(animation.flatten(i), (70, 2))
        sheet.paste(frame.crop((64, 0, 128, 32)), (i % 4 * 64, i // 4 * 32))
        frames.append(frame.resize((384, 64), Image.Resampling.NEAREST))
    sheet.resize((1024, 384), Image.Resampling.NEAREST).save(out / "contact.png")
    frames[0].save(out / "trace.webp", save_all=True, append_images=frames[1:], duration=170, lossless=True, loop=0)
    frames[0].save(out / "still.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
