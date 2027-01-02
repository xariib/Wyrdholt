"""Build Lab. Hand-painted Wet Pixels workshop, balance, tools and measurements.

python -B tools/art/build-lab.py [--ship | --check] [--proof PATH]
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

PUBLIC = ROOT / "apps/mobile/public/art/build-lab"
INK = "#151628"
OAK = "#392639"
BRASS = "#995339"
GOLD = "#e5994a"
LIGHT = "#ffda80"
WHITE = "#fff6cf"
COLD = "#335470"
ICE = "#81dbf4"
GLASS = "#d9ffff"


def workshop():
    d = Drawing(192, 38, pivot=(132, 31), clip="workshop")
    b = d.cel()
    b.rect(INK, 0, 0, 191, 37)
    rng = random.Random(26)
    # The left side remains in shadow under the two-line title.
    for y in range(0, 30, 7):
        for x in range(-9 - y % 3, 193, 16):
            shade = rng.choice(["#212238", "#23273a", "#22243b", "#2c283c"])
            b.rect(shade, x, y, x+14, y+5)
            b.line("#302e41", (x+1, y+1), (x+13, y+1))
    for x in (4, 10, 22, 38, 42, 48, 56, 61, 69, 78, 84):
        w = rng.randint(2, 4)
        top = rng.randint(12, 21)
        col = rng.choice(["#4c323e", "#304052", "#293649", "#483444"])
        b.rect(col, x, top, x+w, 26)
        b.line("#695045", (x, top+1), (x+w, top+1))
        b.dot("#926447", (x+1, 25))
    for x in (16, 29, 34, 53, 65, 74):
        y = rng.randint(19, 22)
        b.ellipse("#365057", x-2, y, x+2, 26)
        b.rect("#2e414f", x-1, y-2, x+1, y+1)
        b.line("#785849", (x-1, y-3), (x+1, y-3))
    b.line("#53333d", (0, 27), (91, 27))
    b.line("#663f43", (0, 5), (93, 5))
    b.line("#39293a", (0, 6), (93, 6))
    for x in (4, 41, 79, 93):
        b.rect("#20192a", x-1, 0, x+2, 29)
        b.line("#48303c", (x, 0), (x, 28))
        b.line("#3f2937", (x+1, 11), (x+6, 6))
    d.add_layer("arch")
    b = d.cel("arch")
    # Moonlit arch directly behind the brass balance.
    for r, col in ((30, "#111827"), (29, "#3e3542"), (27, "#674747"), (26, "#1a192b"),
                   (25, "#253452"), (19, "#2c445b"), (13, "#37566a")):
        b.ellipse(col, 132-r, 21-r, 132+r, 21+r)
    for x, y in ((112, 11), (128, 12), (137, 16), (119, 5), (136, 8), (147, 6), (138, 2)):
        b.dot("#87b8c5", (x, y))
    for x in range(108, 158, 3):
        y = rng.randrange(13, 24)
        col = "#1b3143" if x%2 else "#182738"
        b.poly(col, (x-5, 28), (x, y), (x+5, 28))
    for x in (110, 125, 139, 154):
        b.line("#182338", (x, 0), (x, 29))
        b.line("#253143", (x+1, 0), (x+1, 29))
    for y in (10, 23):
        b.line("#1d2434", (106, y), (158, y))
    for sign in (-1, 1):
        x = 132+sign*31
        b.rect(OAK, x-4, 12, x+4, 28)
        b.rect("#724344", x-1, 13, x+1, 27)
        for y in (9, 12, 25):
            b.rect("#282235", x-5, y, x+5, y+2)
            b.line("#9f6445", (x-4, y), (x+2, y))
        b.dot(GOLD, (x-sign*4, 12), (x, 19))
    d.add_layer("lamp")
    b = d.cel("lamp")
    # Strapped leather books, a clay pot and a candle reflected in the desk.
    for left, y, right, shade in ((166, 25, 188, "#61343a"), (168, 21, 183, "#31434f"),
                                  (171, 17, 187, "#723f3a")):
        b.rect(shade, left, y, right, y+3)
        b.line(BRASS, (left, y), (right, y))
        b.line("#c68655", (left+2, y+1), (right-4, y+1))
        b.line("#8c614b", (left+2, y+2), (right-5, y+2))
        b.line(GOLD, (right-2, y+1), (right-2, y+2))
    b.ellipse("#202537", 84, 19, 96, 29)
    b.ellipse("#364354", 85, 20, 95, 28)
    b.rect("#353848", 87, 18, 93, 22)
    b.line(BRASS, (86, 18), (94, 18))
    b.line("#946344", (94, 21), (95, 23), (95, 25))
    for x, y in ((97, 28), (164, 28), (175, 16)):
        b.ellipse("#552f38", x-4, y-2, x+4, y)
        b.line("#b67346", (x-4, y-2), (x+4, y-2))
        b.rect("#bf7d55", x-1, y-8, x+1, y-3)
        b.line(LIGHT, (x-1, y-8), (x-1, y-4))
        b.line(WHITE, (x-1, y-8), (x+1, y-8))
        b.poly("#d8542f", (x-2, y-10), (x+1, y-15), (x+2, y-10), (x, y-9))
        b.line("#ffd957", (x, y-10), (x+1, y-13))
        b.dot(WHITE, (x, y-10))
    b.rect("#281e2d", 0, 29, 191, 37)
    for x in range(-3, 193, 19):
        for y in (29, 32, 35):
            z = x+rng.randint(-2, 2)
            col = "#423040" if x < 86 else rng.choice(["#71413b", "#6a413d", "#51343b"])
            b.rect(col, z, y, z+17, y+1)
    for x in (97, 164):
        b.line("#c16f43", (x-5, 29), (x+5, 29))
        b.line("#9c5841", (x-3, 32), (x+4, 32))
        b.line("#81403c", (x-5, 35), (x+2, 35))
        b.line(LIGHT, (x-1, 29), (x+3, 29))
    return d


def experiment():
    d = Drawing(64, 38, count=8, ms=150, pivot=(32, 31), clip="experiment")
    d.add_layer("beam")
    d.add_layer("weights")
    for i, tilt in enumerate((0, -1, -2, -1, 0, 1, 2, 1)):
        b = d.cel("ink", i)
        b.ellipse("#231e2f", 18, 30, 46, 34)
        for x, y, w, col in ((-14, 31, 8, "#4985a0"), (12, 31, 8, "#b06536"),
                             (-20, 33, 6, "#335669"), (16, 33, 6, "#944237")):
            b.line(col, (32+x, y), (32+x+w, y))
        b.rect("#281d2d", 28, 4, 36, 31)
        b.rect(BRASS, 29, 4, 35, 29)
        b.line(GOLD, (30, 4), (30, 29))
        b.line("#5e3336", (33, 4), (33, 29))
        b.line(LIGHT, (31, 8), (31, 22))
        for y in (15, 23, 26):
            b.line("#362533", (28, y+1), (36, y+1))
            b.line(GOLD, (28, y), (36, y))
            b.line(LIGHT, (29, y), (31, y))
        for y, w in ((28, 5), (30, 9)):
            b.rect("#392736", 32-w, y, 32+w, y+1)
            b.line(BRASS, (32-w, y), (32+w, y))
            b.line(GOLD, (32-w+1, y), (32, y))
        b = d.cel("beam", i)
        for dx in (-1, 1):
            x, y = 32+dx*17, 6+tilt*dx
            for off, col in ((-1, INK), (2, INK), (1, BRASS), (0, GOLD)):
                b.line(col, (32, 6+off), (x, y+off), (x+dx*4, y-2+off))
            b.dot(LIGHT, (x, y), (x+dx*3, y-2))
            # The pans hang vertically under their pivots, independent of tilt.
            for side in (-1, 1):
                b.line("#623943", (x, y+2), (x+side*9, y+17))
                for u in range(0, 9, 2):
                    b.dot("#edae63", (x+side*u, y+2+round(u*15/9)))
            b.poly(INK, (x-10, y+17), (x+10, y+17), (x+6, y+21), (x-6, y+21))
            b.line(GOLD, (x-9, y+17), (x+9, y+17))
            b.line(BRASS, (x-7, y+18), (x-4, y+20), (x+4, y+20), (x+7, y+18))
            b.line(LIGHT, (x-5, y+18), (x, y+18))
        b.poly(INK, (27, 6), (32, 0), (37, 6), (32, 12))
        b.poly(GOLD, (28, 6), (32, 1), (36, 6), (32, 10))
        b.poly("#663438", (30, 6), (32, 3), (34, 6), (32, 9))
        b.line(LIGHT, (31, 6), (32, 4))
        b.dot(WHITE, (32, 5))
        b = d.cel("weights", i)
        # Tempered blade on the cold pan.
        y = 23-tilt
        b.poly(INK, (9, y-3), (10, y-6), (19, y-14), (22, y-14), (22, y-10), (14, y-2))
        b.poly(COLD, (11, y-3), (11, y-6), (19, y-13), (21, y-13), (21, y-11), (13, y-3))
        b.line(GLASS, (11, y-4), (20, y-13))
        b.line(ICE, (13, y-4), (21, y-12))
        b.line("#457ea6", (13, y-3), (21, y-11))
        b.line(GOLD, (8, y-7), (15, y))
        b.line(BRASS, (8, y-6), (14, y))
        b.line(LIGHT, (9, y-6), (12, y-3))
        b.line(BRASS, (10, y-3), (7, y))
        b.dot(WHITE, (11, y-4), (7, y))
        # Amber reagent and a rising bubble in the other pan.
        y = 23+tilt
        b.ellipse(INK, 43, y-10, 55, y)
        b.ellipse("#b56839", 44, y-9, 54, y-1)
        b.ellipse("#ef5d2f", 45, y-7, 53, y-2)
        b.rect("#92b5bb", 47, y-11, 51, y-9)
        b.rect("#49647b", 48, y-10, 50, y-8)
        b.rect("#b17145", 46, y-12, 52, y-11)
        b.line(LIGHT, (47, y-12), (50, y-12))
        b.line("#ffbf42", (46, y-7), (52, y-7))
        b.line("#ffe368", (46, y-6), (46, y-5), (48, y-3), (51, y-3))
        b.line(WHITE, (45, y-7), (45, y-5))
        b.dot(GLASS, (47, y-11), (53, y-8))
        b.dot(WHITE, (49+(i%3), y-4-i%5))
    # PixelFX glints sweep along the moving blade, then catch the reagent.
    d.add_layer("light")
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
const tilt = [0,-1,-2,-1,0,1,2,1];
for(const [i,t] of tilt.entries()) {
  const f = createFrame(64,38);
  if(i<4) sparkle(painterFor(f),13+i*2,17-i*2-t,[1,2,3,1][i],hex("#ffffff"),hex("#81dbf4"),0);
  if(i>=4) sparkle(painterFor(f),45,17+t,[1,2,2,1][i-4],hex("#fff6cf"),hex("#ffda80"),0);
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    size = d.width*d.height*4
    for i in range(d.count):
        d.cel("light", i).image.frombytes(rgba[i*size:(i+1)*size])
    return d

# Ordered like the result table and tool strip, one native 16 px tile per cel.
MEASURES = ("win", "dps", "hp", "damage", "healing", "absorbed", "elderDamage",
            "xp", "mastery", "gold", "loot", "time")
ACTIONS = ("class", "gear", "training", "rift", "elder", "research", "compare", "play")
RED = "#e53e46"
PINK = "#ff9885"
WINE = "#801f3b"
MINT = "#98f2a4"
MOSS = "#3e9363"
VIOLET = "#a272eb"
LILAC = "#e5b3fc"


def shield(b, border, surface, facets):
    b.poly(border, (1, 3), (7, 1), (14, 3), (13, 10), (8, 15), (3, 11))
    b.poly(surface, (2, 4), (7, 2), (13, 4), (12, 10), (8, 13), (4, 10))
    b.poly(facets, (3, 5), (7, 3), (7, 12), (4, 10))
    b.line(WHITE, (2, 4), (7, 2), (12, 4))
    b.line(border, (7, 4), (7, 12))


def flask(b, liquid, glow):
    b.ellipse(COLD, 2, 5, 13, 14)
    b.ellipse(ICE, 3, 6, 12, 13)
    b.ellipse(liquid, 4, 7, 11, 12)
    b.rect(ICE, 5, 3, 10, 7)
    b.rect(COLD, 6, 3, 9, 6)
    b.rect(BRASS, 5, 1, 10, 3)
    b.line(LIGHT, (5, 1), (9, 1))
    b.line(glow, (4, 8), (11, 8))
    b.line(GLASS, (4, 6), (3, 8), (3, 10))
    b.dot(WHITE, (6, 4), (12, 9))


def measurement(b, name):
    if name == "win":
        b.line(GOLD, (5, 4), (1, 4), (2, 7), (6, 9))
        b.line(GOLD, (10, 4), (14, 4), (13, 7), (9, 9))
        b.rect(BRASS, 6, 8, 9, 12)
        b.line(LIGHT, (7, 9), (7, 12))
        b.poly(BRASS, (3, 1), (12, 1), (11, 8), (8, 10), (4, 8))
        b.poly(GOLD, (4, 2), (10, 2), (9, 7), (7, 9), (5, 7))
        b.line(LIGHT, (4, 3), (5, 6), (6, 7))
        b.line(WHITE, (3, 1), (11, 1))
        b.rect(BRASS, 3, 12, 12, 14)
        b.line(GOLD, (4, 12), (11, 12))
        b.dot(GLASS, (7, 4), (8, 5))
    elif name == "dps":
        for x, y, w in ((1, 5, 3), (0, 7, 2), (10, 11, 4), (8, 13, 3)):
            b.line(RED, (x, y), (x+w, y))
            b.dot(PINK, (x+w, y))
        b.poly(COLD, (3, 9), (11, 1), (14, 1), (14, 5), (6, 12))
        b.line(GLASS, (3, 9), (11, 1), (14, 1))
        b.line(ICE, (5, 10), (13, 2), width=2)
        b.line(BRASS, (1, 14), (4, 11), width=2)
        b.line(GOLD, (2, 8), (7, 13), width=2)
        b.dot(WHITE, (4, 10), (1, 14), (14, 1))
    elif name == "hp":
        b.poly(WINE, (1, 4), (3, 2), (6, 2), (8, 4), (10, 2), (13, 2),
               (15, 5), (14, 9), (8, 15), (1, 8))
        b.poly(RED, (1, 5), (4, 2), (8, 5), (11, 2), (14, 4), (13, 8), (8, 13), (2, 8))
        b.line(PINK, (2, 7), (2, 5), (4, 3), (6, 3), (8, 5))
        b.line(PINK, (10, 4), (12, 3), (13, 4))
        b.dot(WHITE, (3, 5), (4, 4), (11, 4))
    elif name == "damage":
        shield(b, PINK, WINE, RED)
        b.poly(INK, (1, 13), (9, 5), (9, 7), (15, 1), (10, 9), (10, 8), (3, 15))
        b.line(WHITE, (2, 12), (9, 5), (9, 7), (14, 2))
        b.dot(GOLD, (14, 9), (3, 1), (1, 10))
    elif name == "healing":
        flask(b, MOSS, MINT)
        b.rect(GLASS, 7, 7, 8, 12)
        b.rect(GLASS, 5, 9, 10, 10)
    elif name == "absorbed":
        shield(b, ICE, COLD, "#5e7cc8")
        b.poly(GOLD, (5, 7), (8, 4), (11, 7), (8, 11))
        b.dot(WHITE, (7, 6), (8, 7), (1, 2), (14, 1))
    elif name == "elderDamage":
        for x, y in ((1, 7), (13, 8), (4, 3), (11, 12)):
            b.line(VIOLET, (7, 7), (x, y))
            b.dot(LILAC, (x, y))
        b.poly(GOLD, (10, 0), (4, 8), (7, 8), (4, 15), (12, 6), (9, 6), (13, 0))
        b.line(WHITE, (11, 1), (6, 7), (10, 7), (6, 12))
        b.dot(LIGHT, (2, 4), (13, 10))
    elif name == "xp":
        b.rect(BRASS, 1, 3, 14, 13)
        b.poly(LIGHT, (2, 2), (5, 2), (8, 4), (11, 2), (13, 2), (13, 11),
               (11, 11), (8, 13), (5, 11), (2, 11))
        b.line(GOLD, (8, 4), (8, 12))
        for y in (4, 6, 8):
            b.line(BRASS, (3, y), (6, y+1))
            b.line(BRASS, (10, y+1), (12, y))
        b.dot(WHITE, (2, 2), (13, 2), (7, 11))
    elif name == "mastery":
        b.poly(WINE, (5, 7), (11, 7), (13, 15), (8, 12), (3, 15))
        b.line(RED, (6, 10), (5, 13))
        b.line(RED, (10, 10), (11, 13))
        for x, dx in ((1, 1), (14, -1)):
            b.poly(GOLD, (x, 1), (x+dx*4, 3), (x+dx*4, 9), (x, 5))
            b.line(WHITE, (x, 1), (x+dx*3, 3))
        b.ellipse(GOLD, 3, 1, 12, 10)
        b.ellipse(COLD, 4, 2, 11, 9)
        b.line(LIGHT, (2, 5), (4, 6))
        b.line(LIGHT, (13, 5), (11, 6))
        b.poly(ICE, (5, 5), (8, 3), (10, 5), (8, 8))
        b.line(GLASS, (7, 4), (7, 6))
    elif name == "gold":
        for x, y in ((6, 2), (1, 5)):
            b.ellipse(BRASS, x, y, x+8, y+9)
            b.ellipse(LIGHT, x, y, x+8, y+7)
            b.ellipse(GOLD, x+1, y+1, x+7, y+6)
            b.line(BRASS, (x+4, y+2), (x+4, y+5))
            b.line(WHITE, (x+1, y+3), (x+3, y+1))
        b.dot(WHITE, (13, 12), (2, 2))
    elif name == "loot":
        b.rect(OAK, 1, 6, 14, 13)
        b.rect(BRASS, 2, 6, 13, 12)
        b.poly(GOLD, (1, 7), (1, 5), (3, 3), (12, 3), (14, 5), (14, 7))
        b.rect(WINE, 4, 4, 11, 6)
        b.line(RED, (4, 4), (11, 4))
        for x in (2, 13):
            b.line(GOLD, (x, 8), (x, 12))
            b.dot(WHITE, (x, 6))
        b.rect(LIGHT, 6, 7, 9, 10)
        b.rect(COLD, 7, 8, 8, 9)
        b.line(LIGHT, (3, 5), (4, 4), (7, 4))
        b.dot(WHITE, (7, 8), (4, 3), (2, 8))
    elif name == "time":
        b.poly(ICE, (3, 2), (12, 2), (9, 8), (12, 13), (3, 13), (6, 8))
        b.poly(COLD, (4, 3), (11, 3), (8, 8), (11, 12), (4, 12), (7, 8))
        b.poly(LIGHT, (5, 4), (10, 4), (7, 7))
        b.poly(GOLD, (4, 12), (7, 10), (11, 12))
        b.line(WHITE, (7, 7), (7, 10))
        for y in (1, 13):
            b.rect(BRASS, 2, y, 13, y+1)
            b.line(GOLD, (3, y), (12, y))
            b.dot(WHITE, (4, y))

def action(b, name):
    if name == "class":
        b.ellipse(COLD, 3, 2, 12, 12)
        b.rect(COLD, 3, 7, 12, 14)
        b.rect(INK, 5, 8, 10, 14)
        b.line(ICE, (4, 6), (5, 4), (7, 3))
        b.line(GOLD, (3, 7), (12, 7))
        b.line(LIGHT, (7, 2), (7, 10))
        b.dot(GLASS, (6, 3), (7, 7))
        b.line(ICE, (5, 11), (4, 13))
        b.line(ICE, (10, 11), (11, 13))
        for x, s in ((0, 1), (15, -1)):
            b.poly(GOLD, (x, 1), (x+s*2, 4), (x+s*4, 5), (x+s*3, 8), (x, 5))
            b.line(WHITE, (x, 1), (x+s, 4), (x+s*3, 5))
            b.line(ICE, (x+s*3, 8), (x+s*3, 13))
            b.dot(GLASS, (x+s*5, 9))
    elif name == "gear":
        b.poly(COLD, (1, 4), (5, 1), (8, 4), (11, 1), (14, 4), (10, 13), (7, 15), (4, 13))
        for x, s in ((1, 1), (14, -1)):
            b.poly("#5e7893", (x, 5), (x+s*4, 1), (x+s*6, 5), (x+s*3, 8), (x, 7))
            b.line(ICE, (x, 4), (x+s*3, 1), (x+s*4, 2))
            b.line(GOLD, (x, 7), (x+s*3, 8), (x+s*5, 6))
            b.line(ICE, (x+s*3, 10), (x+s*6, 11))
        b.line(BRASS, (4, 12), (11, 12))
        b.rect(GOLD, 7, 11, 8, 13)
        b.dot(GLASS, (7, 11), (4, 1), (11, 1))
    elif name == "training":
        for x, y, col, lit in ((1, 10, BRASS, GOLD), (6, 7, COLD, ICE), (11, 4, MOSS, MINT)):
            b.rect(col, x, y, x+3, 13)
            b.line(lit, (x, 13), (x, y), (x+3, y))
            b.dot(WHITE, (x, y))
        b.line(LIGHT, (1, 7), (4, 4), (6, 4), (8, 1))
        b.line(GOLD, (6, 1), (8, 1), (8, 3))
    elif name == "rift":
        b.ellipse("#532c7a", 1, 1, 14, 14)
        b.ellipse(VIOLET, 2, 2, 13, 13)
        b.ellipse(INK, 4, 4, 11, 11)
        b.line(LILAC, (1, 9), (3, 4), (7, 2), (11, 3), (13, 5))
        b.line(ICE, (4, 11), (8, 13), (13, 10), (14, 7))
        b.poly(VIOLET, (5, 8), (8, 4), (10, 7), (7, 11))
        b.line(WHITE, (8, 5), (6, 8))
        b.dot(WHITE, (13, 2), (2, 12), (7, 2))
    elif name == "elder":
        b.line(BRASS, (2, 14), (9, 7), width=3)
        b.line(GOLD, (2, 13), (9, 6))
        b.poly(COLD, (3, 5), (7, 1), (14, 8), (10, 12))
        b.line(LIGHT, (3, 5), (7, 1), (14, 8), (10, 12))
        b.line(ICE, (5, 7), (9, 3))
        b.line(GOLD, (7, 9), (11, 5))
        b.dot(GLASS, (9, 7), (3, 5), (7, 1), (14, 8))
        b.line(LIGHT, (12, 1), (12, 3))
        b.line(WHITE, (11, 2), (13, 2))
    elif name == "research":
        flask(b, VIOLET, LILAC)
        b.line(INK, (5, 14), (14, 5))
        b.line(WHITE, (4, 14), (14, 4))
        b.poly(COLD, (8, 10), (10, 4), (15, 1), (14, 7), (11, 7), (12, 8))
        b.poly(ICE, (9, 9), (11, 4), (15, 1), (13, 6), (11, 6), (12, 7))
        b.line(GLASS, (8, 10), (14, 3))
    elif name == "compare":
        b.line(GOLD, (7, 2), (7, 13))
        b.line(LIGHT, (2, 6), (7, 4), (13, 2))
        b.line(BRASS, (4, 14), (11, 14))
        b.poly(RED, (0, 9), (6, 9), (3, 13))
        b.line(PINK, (0, 9), (6, 9))
        b.poly(MOSS, (9, 9), (12, 4), (15, 9))
        b.line(MINT, (9, 9), (12, 4), (15, 9))
        b.dot(WHITE, (7, 4))
    elif name == "play":
        b.poly(MOSS, (3, 1), (14, 7), (14, 9), (3, 15))
        b.poly(MINT, (4, 2), (13, 8), (4, 13))
        b.poly("#21766b", (6, 5), (10, 8), (6, 10))
        b.line(GLASS, (3, 12), (3, 1), (11, 6))
        b.dot(WHITE, (6, 7), (14, 8))


def icons(name, keys, draw):
    d = Drawing(16, 16, count=len(keys), pivot=(8, 8), clip=name, loop=False)
    for i, label in enumerate(keys):
        draw(d.cel("ink", i), label)
        assert d.flatten(i).getbbox(), label
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="build-lab-"))
    bench, scales = workshop(), experiment()
    total = 0
    for doc in (bench, scales, icons("metrics", MEASURES, measurement), icons("actions", ACTIONS, action)):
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
        image.resize((image.width*4, image.height*4), Image.Resampling.NEAREST).save(out / file)
        total += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    frames = []
    sheet = Image.new("RGBA", (384, 76*scales.count))
    for i in range(scales.count):
        scene = bench.flatten()
        scene.alpha_composite(scales.flatten(i), (100, 0))
        frame = scene.resize((384, 76), Image.Resampling.NEAREST)
        frames.append(frame)
        sheet.paste(frame, (0, i*76))
    frames[0].save(out / "weighing.webp", save_all=True, append_images=frames[1:],
                   duration=scales.frames[0].ms, lossless=True, loop=0)
    sheet.save(out / "motion.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
