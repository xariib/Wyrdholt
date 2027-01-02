"""Hand-painted Synergy Codex and Elder research emblems.

python -B tools/art/synergy-codex.py [--ship | --check] [--proof PATH]
"""
import argparse
from pathlib import Path
import random
import subprocess
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export
from wet_pixels.sheet_input import load

PUBLIC = ROOT / "apps/mobile/public/art/library"
INK, SHADE, OAK = "#151628", "#302339", "#553042"
BRASS, GOLD, LIGHT, WHITE = "#a3593a", "#e79540", "#ffda73", "#fff5c9"
NAVY, SEA, ICE, GLASS = "#33476c", "#4296bf", "#7fe3ff", "#d9ffff"
BARK, MOSS, LEAF, BUD = "#234651", "#3a9164", "#86da70", "#ddf78d"
PURPLE, LILAC, PINK = "#6646a8", "#b58aff", "#f7c7ff"
WINE, RED, CORAL, SUN = "#932344", "#f04544", "#ff8e74", "#ffe4a8"


def codex():
    d = Drawing(160, 40, pivot=(112, 33), clip="codex")
    b = d.cel()
    # Reserve the dim shelves at the left for the title.
    b.rect(INK, 0, 0, 159, 39)
    rng = random.Random(771)
    for y in (13, 27):
        for x in range(0, 81, 5):
            z = y-rng.randint(6, 12)
            c = rng.choice(("#242036", "#22273d", "#26283a", "#312038"))
            b.rect(c, x, z, x+3, y-2)
            b.line("#39293a", (x, y-4), (x+3, y-4))
            b.line("#35283a", (x, z+1), (x+3, z+1))
        b.line("#34253a", (0, y-1), (81, y-1))
        b.line("#39283c", (0, y), (81, y))
    for x in (4, 28, 54, 75):
        b.rect("#251c30", x, 0, x+2, 29)
        b.line("#352538", (x, 0), (x, 28))
    d.add_layer("alcove")
    b = d.cel("alcove")
    for radius, color in ((41, OAK), (39, "#92604c"), (38, SHADE), (36, "#25304b"),
                          (31, "#354062"), (29, "#273451"), (21, "#364564"), (18, "#202e49")):
        b.ellipse(color, 112-radius, 32-radius, 112+radius, 32+radius)
    b.line("#8c684e", (81, 4), (112, 26), (143, 4))
    b.line("#635550", (81, 7), (112, 29), (143, 7))
    for x, y in ((79, 10), (99, 2), (103, 17), (121, 21), (138, 2), (146, 12),
                 (82, 16), (87, 2), (95, 21), (112, 20), (141, 23), (124, 6)):
        b.dot("#b0a679", (x, y))
    b.rect("#352537", 0, 29, 159, 39)
    for y in (29, 32, 35, 38):
        for left in range(0, 160, 26):
            x = left+rng.randint(-3, 3)
            b.rect("#58313b" if x<59 else "#713842", x, y, x+22, y+1)
    # A distant candle, a feather and a stoneware inkwell frame the book.
    for x, y in ((65, 31), (72, 33)):
        b.ellipse("#583137", x-4, y-19, x+4, y-10)
        b.ellipse("#894034", x-3, y-18, x+3, y-11)
        b.ellipse("#28192b", x-4, y-2, x+4, y)
        b.rect("#aa6744", x-2, y-10, x+1, y-2)
        b.line(LIGHT, (x-2, y-10), (x-2, y-4))
        b.line(WHITE, (x-2, y-10), (x+1, y-10))
        b.poly(RED, (x-2, y-12), (x, y-18), (x+2, y-12), (x, y-11))
        b.line(LIGHT, (x, y-12), (x, y-16))
        b.dot(WHITE, (x-1, y-13))
        b.line(BRASS, (x-3, y+2), (x+2, y+2))
        b.line(GOLD, (x-1, y+2), (x, y+2))
    b.poly("#34677c", (149, 24), (150, 13), (159, 4), (157, 15), (154, 16),
           (156, 17), (152, 21))
    b.line("#79aeb9", (149, 24), (152, 15), (158, 7))
    b.line("#e4c487", (147, 28), (151, 18))
    b.ellipse(INK, 143, 24, 154, 33)
    b.ellipse(NAVY, 144, 25, 153, 31)
    b.rect(INK, 145, 23, 151, 25)
    b.line(BRASS, (145, 23), (151, 23))
    b.line("#8daba8", (145, 27), (145, 29))
    d.add_layer("manuscript")
    b = d.cel("manuscript")
    b.ellipse("#281b2d", 74, 30, 148, 38)
    for side in (-1, 1):
        def p(x, y):
            return 112+side*x, y
        b.poly(INK, p(0, 26), p(26, 19), p(35, 34), p(8, 36), p(3, 37), p(0, 37))
        b.poly("#95353c", p(0, 26), p(27, 21), p(34, 33), p(7, 35), p(0, 36))
        b.line(GOLD, p(34, 33), p(7, 35), p(3, 36))
        b.poly(BRASS, p(0, 24), p(26, 21), p(31, 32), p(6, 33), p(0, 35))
        b.line("#de8b4e", p(31, 31), p(7, 32), p(1, 34))
        b.poly("#edb168", p(0, 24), p(8, 21), p(23, 20), p(30, 30), p(10, 30), p(0, 33))
        b.poly(LIGHT, p(0, 25), p(8, 21), p(22, 21), p(29, 29), p(10, 29), p(0, 33))
        b.line(WHITE, p(0, 25), p(8, 22), p(22, 21))
        b.line(WHITE, p(1, 33), p(9, 29), p(28, 29))
        b.line(BRASS, p(1, 26), p(1, 32))
        for y in (24, 26, 28):
            b.line("#9f573d", p(5, y+1), p(9, y), p(13 if y != 26 else 11, y))
            b.line("#a96447", p(13 if y == 26 else 15, y), p(17 if y == 28 and side > 0 else 21+y-24, y))
        b.line("#f9e194", p(21, 22), p(26, 28))
    b.poly("#147583", (118, 30), (121, 29), (123, 39), (120, 37), (118, 39))
    b.line("#59bec0", (120, 30), (121, 36))
    # Exact three 16 px combat glyphs, imported with the original pivot.
    sigils = load(PUBLIC.parent/"refined-pixel/vfx/elder-sigils.png", cell=(16,16), count=3, pivot=(8,8))
    d.add_layer("insignia")
    b = d.cel("insignia")
    for i, (x, y) in enumerate(((90, 11), (112, 10), (134, 11))):
        b.ellipse("#614341", x-10, y-10, x+9, y+9)
        b.ellipse("#af794f", x-9, y-9, x+8, y+8)
        b.ellipse("#172036", x-8, y-8, x+7, y+7)
        b.paste(sigils.cel("ink", i).select(0, 0, 15, 15), x-8, y-8, over=True)
    return d


def radiance():
    d = Drawing(160, 40, count=8, ms=150, pivot=(112, 33), clip="codex-light")
    for i in range(d.count):
        b = d.cel("ink", i)
        for x, y, col in ((90, 20, BUD), (112, 19, ICE), (134, 20, LIGHT)):
            side = (x-112)//22
            b.line("#c07438", (112, 28), (112+side*7, 23), (x, y))
            b.line(col, (112, 27), (112+side*7, 22), (x, y))
            step = min(7, i+1)
            u = 112+round((x-112)*step/8)
            v = 27-round((27-y)*step/8)-(2 if side and 2 <= i <= 5 else 0)
            b.line(col, (u-1, v), (u+1, v))
            b.line(col, (u, v-1), (u, v+1))
            b.dot(GLASS, (u, v))
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<8; i++) {
  const f=createFrame(160,40), p=painterFor(f);
  for (const [x,y,tone] of [[85,6,"#cbf37f"],[117,4,"#73ede8"],[136,16,"#ffcf6a"]]) {
    const radius = [0,0,0,0,1,2,3,1][i];
    if (radius) sparkle(p,x,y,radius,hex("#ffffed"),hex(tone),0);
  }
  sparkle(p,112,27,[4,3,2,1,1,1,2,3][i],hex("#fffef1"),hex("#ffdd6c"),0);
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    d.add_layer("light")
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    size = d.width*d.height*4
    for i in range(d.count):
        d.cel("light", i).image.frombytes(rgba[i*size:(i+1)*size])
    return d


# The order is part of the Library's display contract. The three emblems in each
# row belong to the same Arm, but the object changes with the field of study.
TOPICS = (
    "Ancient Knowledge", "Extended Bloom", "Harvest Stacks",
    "Rift Fortune", "Rare Discovery", "Portal Stability",
    "Celestial Harvest", "Burning Ground", "Cosmic Echo",
    "Forked Current", "Lingering Charge", "Thunderhead",
    "Umbra", "Crescent Cut", "Dusk Wounds",
    "Coal Bed", "Ash Trail", "Rekindling",
    "Bark Layers", "Living Rampart", "Sap Return",
    "Hoarfrost", "Brittle Guard", "Deep Winter",
    "Red Harvest", "Blood Reserve", "Crimson Reach",
    "Pack Tactics", "Moonlit Hunt", "Last Howl",
)


def gleam(b, x, y, color=LIGHT, r=1):
    b.line(color, (x-r, y), (x+r, y))
    b.line(color, (x, y-r), (x, y+r))
    b.dot(GLASS, (x, y))


def jewel(b, x, y, w, h, shade, main, rim):
    b.poly(shade, (x-w, y), (x, y-h), (x+w, y), (x, y+h))
    b.poly(main, (x-w+1, y), (x, y-h+1), (x, y+h-1))
    b.line(rim, (x-w+1, y), (x, y-h+1), (x+w-1, y))
    b.line(rim, (x, y-1), (x, y+h-1))
    b.dot(GLASS, (x, y-h+1))


def ember(b, x, y):
    b.poly(WINE, (x-4, y-4), (x-4, y-9), (x-2, y-7), (x, y-12),
           (x+3, y-5), (x+4, y-8), (x+4, y-3), (x+1, y), (x-2, y))
    b.poly(RED, (x-3, y-5), (x-2, y-8), (x-1, y-6), (x, y-10),
           (x+3, y-4), (x+1, y), (x-2, y-1))
    b.poly(GOLD, (x-2, y-4), (x-1, y-3), (x, y-7), (x+2, y-2), (x, y), (x-2, y-1))
    b.line(WHITE, (x, y-3), (x, y-1))


def leaf(b, x, y, s):
    b.poly(MOSS, (x, y), (x+s, y-3), (x+s*5, y-4), (x+s*4, y-1))
    b.line(LEAF, (x, y), (x+s*4, y-3))
    b.dot(BUD, (x+s*3, y-2))


def worldtree(b, k):
    if k == 0:  # Codex bound in fresh bark.
        b.rect(OAK, 1, 4, 14, 14)
        b.poly(GOLD, (1, 4), (5, 4), (8, 6), (11, 4), (14, 4), (14, 12),
               (10, 12), (8, 14), (5, 12), (1, 12))
        for x, s in ((2, 1), (13, -1)):
            b.line(WHITE, (x, 5), (x+s*3, 5), (x+s*5, 7))
            for y in (8, 10):
                b.line(BRASS, (x, y), (x+s*3, y+1))
        b.line(MOSS, (8, 13), (8, 2))
        leaf(b, 7, 5, -1)
        leaf(b, 8, 5, 1)
        b.dot(WHITE, (8, 6), (8, 1))
    if k == 1:  # Sunlit bloom.
        b.line(MOSS, (8, 14), (8, 6))
        leaf(b, 7, 14, -1)
        leaf(b, 8, 13, 1)
        for x, y in ((7, 1), (12, 4), (10, 8), (5, 8), (3, 4)):
            b.ellipse(MOSS, x-2, max(0,y-1), x+2, y+2)
            b.line(BUD, (x, y), (7, 5), width=2)
            b.dot(WHITE, (x, y))
        b.ellipse(GOLD, 5, 3, 10, 7)
        b.line(LIGHT, (6, 5), (8, 4))
        b.dot(WHITE, (7, 4))
    if k == 2:  # Three sheaves bound with one knot.
        for x, u in ((4, 2), (8, 8), (11, 13)):
            b.line(BRASS, (x, 14), (8, 11), (u, 3))
            for j in range(3):
                y = 2+j*2+(1 if u != 8 else 0)
                v = u + (1 if u == 2 else -1 if u == 13 else 0)*j
                b.line(GOLD, (v-1, y), (v, y+2), (v+1, y))
                b.dot(WHITE if j == 0 else LIGHT, (v-1, y), (v+1, y))
        b.line(LEAF, (5, 10), (10, 11), width=2)
        b.dot(BUD, (7, 10))


def treasure(b, k):
    if k == 0:
        b.ellipse(SEA, 1, 1, 13, 13)
        b.ellipse(INK, 3, 3, 11, 11)
        b.line(ICE, (1, 6), (3, 3), (6, 1), (8, 1))
        b.ellipse(BRASS, 6, 6, 14, 15)
        b.ellipse(LIGHT, 6, 6, 14, 13)
        b.ellipse(GOLD, 7, 7, 13, 12)
        b.line(BRASS, (10, 8), (10, 11))
        b.line(WHITE, (7, 9), (9, 7))
        gleam(b, 12, 3, ICE)
    if k == 1:
        jewel(b, 7, 8, 6, 7, PURPLE, LILAC, PINK)
        b.line(ICE, (3, 10), (7, 14), (12, 9))
        gleam(b, 12, 4, ICE, 2)
        gleam(b, 2, 3, LIGHT)
    if k == 2:
        for x in (2, 13):
            b.rect(NAVY, x-1, 3, x+1, 14)
            b.line(GOLD, (x-1, 4), (x+1, 4))
            b.line(SEA, (x, 5), (x, 12))
            b.dot(LIGHT, (x, 2))
        b.line(GOLD, (1, 14), (14, 14))
        b.line(SEA, (4, 10), (6, 12), (10, 11), (11, 7), (8, 5), (5, 7))
        b.line(ICE, (5, 7), (6, 4), (8, 3), (11, 5), (11, 7))
        gleam(b, 8, 8, ICE)


def starfall(b, k):
    if k == 0:
        b.poly(GOLD, (1, 9), (6, 10), (8, 13), (12, 9), (15, 8), (12, 13), (8, 15), (3, 13))
        b.line(LIGHT, (2, 10), (7, 13), (12, 11))
        b.line(SEA, (6, 7), (13, 1), (10, 6))
        gleam(b, 7, 7, LIGHT, 3)
        gleam(b, 2, 3, ICE)
    if k == 1:
        ember(b, 7, 12)
        b.line(BRASS, (1, 13), (5, 12), (8, 13), (13, 12), (15, 13), width=2)
        b.line(LIGHT, (2, 12), (6, 12), (8, 14), (11, 12), (14, 12))
        b.dot(RED, (1, 8), (13, 6), (12, 14))
        b.dot(ICE, (4, 2), (12, 4))
    if k == 2:
        for x, y, color, size in ((3, 3, ICE, 2), (6, 6, SEA, 3), (10, 10, LIGHT, 4)):
            b.poly(color, (x-size, y), (x-1, y-1), (x, y-size), (x+1, y-1),
                   (x+size, y), (x+1, y+1), (x, y+size), (x-1, y+1))
            gleam(b, x, y, WHITE)
        b.dot(ICE, (12, 3), (3, 12))


def storm(b, k):
    if k == 0:
        b.poly(SEA, (10, 0), (3, 8), (6, 8), (1, 14), (9, 8), (8, 15), (12, 6), (9, 6), (13, 1))
        b.line(GLASS, (11, 1), (5, 7), (8, 7), (3, 12))
        b.line(ICE, (8, 7), (11, 7), (9, 13))
        b.dot(GLASS, (10, 9), (9, 12), (9, 7))
        gleam(b, 5, 3, GOLD)
    if k == 1:
        b.ellipse(NAVY, 2, 2, 13, 13)
        b.line(ICE, (2, 9), (3, 5), (6, 3), (10, 3), (13, 7))
        b.line(SEA, (13, 8), (11, 12), (8, 13), (4, 11))
        b.line(GLASS, (9, 4), (6, 8), (9, 7), (7, 11))
        for y in (1, 13):
            b.rect(BRASS, 5, y, 10, y+1)
            b.line(LIGHT, (5, y), (9, y))
        b.dot(WHITE, (4, 5), (11, 10))
    if k == 2:
        for x, y in ((4, 7), (8, 4), (12, 7)):
            b.ellipse(NAVY, x-4, y-3, min(15,x+3), y+3)
            b.ellipse(SEA, x-3, y-3, x+2, y+1)
            b.line(ICE, (x-3, y-1), (x-1, y-3), (x+1, y-3))
        b.line(GOLD, (9, 7), (5, 11), (9, 11), (6, 15), width=2)
        b.line(WHITE, (9, 7), (6, 10), (9, 10), (7, 13))


def eclipse(b, k):
    if k == 0:
        b.ellipse(PURPLE, 1, 1, 14, 14)
        b.ellipse(LILAC, 2, 2, 13, 13)
        b.ellipse(INK, 3, 3, 12, 12)
        b.line(LIGHT, (3, 10), (5, 12), (9, 13), (13, 10))
        gleam(b, 11, 11, LIGHT, 2)
    if k == 1:
        b.poly(PURPLE, (14, 1), (13, 7), (8, 11), (4, 12), (3, 8), (9, 7))
        b.line(PINK, (4, 8), (9, 6), (14, 1))
        b.line(LILAC, (5, 9), (10, 7), (13, 4))
        b.line(BRASS, (2, 14), (5, 10), width=2)
        b.line(LIGHT, (1, 8), (7, 13), width=2)
        gleam(b, 6, 4, PINK)
    if k == 2:
        for i in range(3):
            x = 3+4*i
            b.poly(PURPLE, (x+3, 1), (x, 9), (x-2, 12), (x, 5))
            b.line(LILAC, (x+2, 3), (x-1, 10))
            b.line(PINK, (x+2, 3), (x, 6))
        b.poly(RED, (6, 10), (8, 14), (5, 15), (4, 14))
        b.dot(WHITE, (5, 13))


def inferno(b, k):
    if k == 0:
        b.ellipse(WINE, 1, 6, 14, 14)
        for x, y in ((4, 10), (8, 7), (12, 10), (8, 12)):
            b.poly(RED, (x-3, y), (x, y-3), (x+3, y-1), (x+2, y+2), (x-1, y+2))
            b.poly(OAK, (x-2, y), (x, y-2), (x+2, y), (x, y+1))
            b.line(GOLD, (x-2, y), (x, y-2), (x+2, y-1))
        b.dot(LIGHT, (2, 5), (11, 3), (5, 2), (9, 5))
    if k == 1:
        b.poly(BRASS, (1, 4), (6, 8), (12, 8), (14, 14), (3, 10), (7, 10))
        for x, y, col in ((2, 3, "#8b7681"), (5, 5, "#a88982"), (6, 7, "#6d5f73"),
                          (9, 7, BRASS), (11, 10, RED)):
            b.ellipse(col, x-2, y-2, x+2, y+1)
            b.line(CORAL, (x-1, y-2), (x+1, y-2))
        b.line(GOLD, (3, 7), (7, 9), (12, 10), (14, 14))
        b.dot(LIGHT, (3, 12), (9, 3), (11, 8))
        b.dot(RED, (1, 9), (7, 13), (13, 5))
    if k == 2:
        ember(b, 8, 12)
        b.line(BRASS, (1, 9), (4, 13), (10, 14), (14, 11), width=2)
        b.line(LIGHT, (1, 9), (4, 12), (10, 13), (14, 10))
        gleam(b, 12, 4, LIGHT)


def guardian(b, k):
    if k == 0:
        b.ellipse(OAK, 1, 2, 14, 14)
        b.ellipse(BRASS, 2, 2, 13, 12)
        b.ellipse(GOLD, 3, 3, 12, 11)
        b.ellipse(BRASS, 4, 4, 11, 10)
        b.ellipse(LIGHT, 5, 5, 10, 9)
        b.ellipse(BRASS, 6, 6, 9, 8)
        b.line(OAK, (8, 7), (10, 9), (14, 9))
        leaf(b, 9, 5, 1)
    if k == 1:
        for x, h in ((3, 4), (8, 1), (13, 4)):
            b.poly(BRASS, (x, h), (x+2, h+3), (x+2, 14), (x-2, 14), (x-2, h+3))
            b.line(GOLD, (x, h), (x-1, h+3), (x-1, 13))
            b.line(OAK, (x+1, h+3), (x+1, 14))
        b.line(MOSS, (1, 10), (8, 13), (14, 8), width=2)
        leaf(b, 7, 12, -1)
        leaf(b, 9, 11, 1)
    if k == 2:
        b.poly(BRASS, (8, 0), (12, 8), (12, 12), (8, 15), (3, 12), (4, 8))
        b.poly(GOLD, (8, 2), (11, 8), (11, 11), (8, 14), (4, 11), (5, 8))
        b.line(LIGHT, (8, 5), (5, 9), (6, 12), (9, 12), width=2)
        b.line(WHITE, (6, 7), (5, 10))
        leaf(b, 8, 6, -1)
        leaf(b, 9, 6, 1)


def winter(b, k):
    if k == 0:
        for x, y, u, v in ((7, 1, 2, 0), (13, 4, 0, 2), (13, 11, 0, 2),
                           (7, 14, 2, 0), (1, 11, 0, 2), (1, 4, 0, 2)):
            b.line(ICE, (7, 8), (x, y))
            mid = (7+2*x)//3, (8+2*y)//3
            b.line(SEA, (x-u, y-v), mid, (x+u, y+v))
        jewel(b, 7, 8, 3, 4, SEA, ICE, GLASS)
    if k == 1:
        b.poly(ICE, (1, 3), (7, 1), (14, 3), (12, 11), (8, 15), (3, 11))
        b.poly(SEA, (2, 4), (7, 2), (13, 4), (11, 10), (8, 13), (4, 10))
        b.line(GLASS, (1, 4), (7, 2), (13, 4))
        b.line(INK, (10, 1), (6, 7), (9, 7), (5, 13), width=2)
        b.line(GLASS, (11, 1), (7, 6), (10, 6), (7, 12))
        b.dot(GLASS, (13, 12), (2, 9), (4, 4))
    if k == 2:
        b.poly(NAVY, (0, 14), (7, 1), (15, 14))
        b.poly(SEA, (0, 14), (7, 1), (6, 10), (8, 9), (5, 14))
        b.poly(ICE, (1, 11), (7, 1), (12, 9), (8, 6), (6, 10), (5, 7))
        b.line(GLASS, (4, 6), (7, 1), (10, 5))
        b.line(ICE, (0, 14), (7, 13), (14, 14))
        gleam(b, 13, 3, GLASS)


def blood(b, k):
    if k == 0:
        b.poly(WINE, (2, 7), (5, 4), (6, 8), (8, 5), (9, 12), (6, 14))
        b.line(RED, (2, 4), (6, 8), (4, 10), (8, 13))
        b.line(CORAL, (3, 4), (5, 7), (5, 4))
        b.poly(SEA, (6, 1), (12, 2), (14, 6), (12, 10), (6, 13), (10, 8), (10, 5))
        b.line(GLASS, (6, 1), (11, 2), (13, 6), (11, 10))
        b.line(ICE, (8, 2), (11, 6), (9, 9))
        b.line(BRASS, (2, 14), (8, 10), width=2)
        b.line(GOLD, (5, 9), (9, 13))
        b.dot(WHITE, (7, 11), (1, 14))
    if k == 1:
        b.ellipse(WINE, 2, 5, 13, 14)
        b.ellipse(RED, 3, 6, 12, 13)
        b.rect(WINE, 5, 3, 10, 7)
        b.rect(BRASS, 5, 1, 10, 3)
        b.line(LIGHT, (6, 1), (9, 1))
        b.line(CORAL, (3, 9), (5, 7), (10, 7), (12, 9))
        b.line(WHITE, (4, 8), (3, 10))
        b.line(GOLD, (4, 4), (11, 4))
        b.line(PINK, (8, 9), (10, 11), (8, 12))
    if k == 2:
        b.poly(WINE, (1, 8), (4, 10), (4, 3), (6, 3), (6, 1), (8, 1),
               (10, 2), (11, 6), (14, 4), (11, 13), (6, 15))
        for x, y in ((4, 3), (7, 1), (10, 2), (13, 5)):
            b.line(RED, (x, y), (x-1, 9), width=2)
            b.line(CORAL, (x, y), (x, y+3))
        b.line(RED, (1, 7), (5, 12), (9, 11), width=2)
        b.line(CORAL, (1, 7), (5, 11))
        gleam(b, 8, 9, LIGHT)


def pack(b, k):
    if k == 0:
        for x, y in ((2, 6), (6, 3), (10, 3), (13, 6)):
            b.ellipse(MOSS, x-1, y-1, x+1, y+1)
            b.line(ICE, (x-1, y), (x, y-2), (x+1, y))
        b.poly(SEA, (3, 11), (7, 7), (9, 7), (13, 11), (11, 14), (8, 13), (5, 14))
        b.line(ICE, (4, 11), (7, 8), (9, 8), (12, 11))
        b.dot(GLASS, (6, 9), (7, 8))
    if k == 1:
        b.ellipse(LIGHT, 5, 1, 14, 10)
        b.ellipse(INK, 4, 0, 12, 8)
        b.poly(BARK, (1, 4), (5, 6), (7, 2), (8, 7), (10, 10), (14, 11),
               (12, 13), (7, 12), (4, 15), (4, 12), (1, 13), (3, 9))
        b.line(SEA, (1, 4), (5, 7), (7, 3), (8, 8))
        b.line(ICE, (2, 11), (5, 9), (8, 11), (12, 12))
        b.line(GOLD, (5, 8), (7, 9))
        b.line(SEA, (8, 9), (10, 11), (12, 11))
        b.dot(WHITE, (6, 8), (10, 11), (11, 11), (2, 4))
    if k == 2:
        b.poly(BARK, (1, 14), (4, 9), (1, 6), (6, 7), (10, 3), (11, 6),
               (8, 9), (12, 7), (9, 12), (9, 14))
        b.line(SEA, (1, 6), (6, 7), (10, 3))
        b.line(ICE, (4, 13), (6, 10), (10, 8))
        b.line(SEA, (5, 13), (7, 11), (8, 14))
        b.line(ICE, (7, 6), (9, 4))
        b.line(GOLD, (4, 8), (6, 8))
        b.dot(WHITE, (6, 8), (9, 5), (10, 8))
        b.line(LIGHT, (10, 1), (13, 2), (14, 5))
        b.line(ICE, (13, 7), (12, 10))
        b.dot(GLASS, (5, 2), (2, 10))


def badges():
    painters = (worldtree, treasure, starfall, storm, eclipse, inferno, guardian, winter, blood, pack)
    assert len(painters)*3 == len(TOPICS) == 30
    d = Drawing(16, 16, count=len(painters)*3, pivot=(8, 8), clip="elder-research", loop=False)
    fingerprints = set()
    for i, painter in enumerate(painters):
        for k in range(3):
            idx = 3*i+k
            painter(d.cel("ink", idx), k)
            pixels = d.flatten(idx)
            assert pixels.getbbox(), TOPICS[idx]
            assert pixels.tobytes() not in fingerprints, TOPICS[idx]
            fingerprints.add(pixels.tobytes())
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="synergy-codex-"))
    bench, scales = codex(), radiance()
    total = 0
    for doc in (bench, scales, badges()):
        name = doc.clip
        doc.save(out / name, sheets=(doc.count, 1))
        dest = out / (name+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        file = name+".png"
        with Image.open(dest / file) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][name]["frames"]):
            assert frame["rect"] == [doc.width*i, 0, doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*2, image.height*2), Image.Resampling.NEAREST).save(out / file)
        total += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    frames = []
    sheet = Image.new("RGBA", (320, 80*scales.count))
    for i in range(scales.count):
        scene = bench.flatten()
        scene.alpha_composite(scales.flatten(i), (0, 0))
        frame = scene.resize((320, 80), Image.Resampling.NEAREST)
        frames.append(frame)
        sheet.paste(frame, (0, i*80))
    frames[0].save(out / "synergy.webp", save_all=True, append_images=frames[1:],
                   duration=scales.frames[0].ms, lossless=True, loop=0)
    sheet.save(out / "motion.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
