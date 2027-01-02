"""Buried Forge. Wet Pixels original scenery and characters, transparent at native pitch.

python -B tools/art/buried-forge.py [--ship | --check] [--proof PATH]
"""
import argparse
from pathlib import Path
import math
import random
import subprocess
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art"
INK, EDGE, SLATE, STEEL, SILVER = "#161724", "#272639", "#3e4056", "#69738b", "#afc3c6"
ASH, OAK, RUST, BRASS = "#392434", "#68333a", "#995040", "#cb7c48"
GOLD, LIGHT, WHITE = "#f4ad52", "#ffcf70", "#fff4b6"
POOL, TIDE, WASH, ICE, GLASS = "#1d3145", "#22536a", "#33899b", "#79d7d1", "#d9ffff"
COAL, RED, FLAME, SUN = "#871f32", "#d63c2b", "#ff7335", "#ffec82"


def gate(b, x, y):
    # The same arch, hearth and copper antlers in the passage and its combat plate.
    for r, col in ((16, INK), (15, RUST), (14, ASH), (11, BRASS), (10, INK), (8, COAL)):
        b.ellipse(col, x-r, y-r, x+r, y+r)
        b.rect(col, x-r, y, x+r, y+10)
    for dx in (-1, 1):
        for j in range(4):
            u, v = x+dx*(10+j), y-9+j*5
            b.line(OAK, (u, v+1), (u+dx*4, v-1))
        b.line(GOLD, (x+dx*10, y), (x+dx*10, y+7))
        b.line(BRASS, (x+dx*2, y-14), (x+dx*7, y-17), (x+dx*8, y-23))
        b.line(LIGHT, (x+dx*7, y-19), (x+dx*11, y-20), (x+dx*12, y-23))
        b.line(BRASS, (x+dx*12, y-4), (x+dx*12, y+7))
        for offset in (-4, 0, 4, 7):
            b.line(OAK, (x+dx*11, y+offset), (x+dx*16, y+offset))
            b.dot(GOLD, (x+dx*12, y+offset+1))
    b.poly(RED, (x-7, y+10), (x-6, y+1), (x-4, y+5), (x, y-6), (x+4, y+6),
           (x+6, y-2), (x+7, y+10))
    b.poly(FLAME, (x-5, y+10), (x-3, y+2), (x, y+4), (x+1, y-4), (x+6, y+10))
    b.poly(SUN, (x-4, y+10), (x-2, y+5), (x, y+7), (x+2, y+1), (x+4, y+10))
    for u in (-6, -2, 2, 6):
        b.line(INK, (x+u, y-6), (x+u, y+10))
    b.poly(INK, (x-4, y-14), (x, y-19), (x+4, y-14), (x, y-10))
    b.poly(BRASS, (x-3, y-14), (x, y-18), (x+3, y-14), (x, y-11))
    b.line(GLASS, (x, y-16), (x, y-13))


def routes():
    d = Drawing(192, 52, pivot=(96, 42), clip="routes")
    b = d.cel()
    rng = random.Random(840)
    b.rect(INK, 0, 0, 191, 51)
    for side in (-1, 1):
        colors = (POOL, TIDE, WASH, ICE) if side < 0 else (ASH, OAK, RUST, FLAME)
        for i in range(3):
            y = 8+i*8
            x = 96 if side > 0 else 0
            b.rect(colors[i], x, y, x+95, 51)
        for u in (8, 24, 40, 56, 72, 88):
            x = 96+side*u
            y = rng.randrange(3, 10)
            b.rect(EDGE, x-2, 0, x+2, 32)
            b.line(INK, (x-2*side, 2), (x-2*side, 29))
            b.line(colors[2], (x+side*2, y+6), (x+side*2, 26))
            for z in (y, y+3, 25):
                b.rect(INK, x-3, z, x+3, z+1)
                b.line(SLATE, (x-2, z), (x+2, z))
        for _ in range(25):
            x = 96+side*rng.randrange(96)
            b.poly(INK, (x-6, 0), (x+4, 0), (x, rng.randrange(5, 15)))
            b.dot(colors[3], (x, rng.randrange(12, 24)))
    d.add_layer("sluice")
    b = d.cel("sluice")
    for x, h in ((14, 14), (31, 8), (60, 16)):
        b.rect(INK, x-2, h, x+12, h+2)
        b.line(STEEL, (x-2, h), (x+12, h))
        for i, c in enumerate((POOL, WASH, ICE, WASH, TIDE, WASH, ICE, WASH)):
            b.line(c, (x+i, h+3), (x+i+1, 33))
        b.line(GLASS, (x+2, h+4), (x+2, h+8))
        b.line(GLASS, (x+6, h+9), (x+7, 29))
        b.ellipse(ICE, x-2, 30, x+11, 33)
        b.line(GLASS, (x-1, 32), (x+11, 32))
    b.rect(TIDE, 0, 34, 96, 51)
    for _ in range(85):
        x, y = rng.randrange(93), rng.randrange(34, 52)
        b.line(rng.choice((POOL, WASH, TIDE, ICE)), (x, y), (x+rng.randrange(2, 8), y))
    for x, y in ((77, 47), (65, 44), (53, 42), (42, 38), (51, 35), (62, 33), (73, 31)):
        b.ellipse(POOL, x-7, y-1, x+7, y+3)
        b.ellipse(SLATE, x-6, y-2, x+6, y+1)
        b.line(SILVER, (x-5, y-1), (x+4, y-1))
        b.line(ICE, (x-5, y+3), (x+4, y+3))
        b.dot(GLASS, (x-4, y-1), (x+3, y+3))
        b.line(STEEL, (x-3, y), (x+2, y))
    d.add_layer("coals")
    b = d.cel("coals")
    b.rect(ASH, 96, 31, 191, 51)
    for _ in range(125):
        x, y = rng.randrange(105, 192), rng.randrange(26, 52)
        b.ellipse(rng.choice((INK, ASH, COAL)), x-3, y-1, x+2, y+2)
        b.line(rng.choice((COAL, RED, RUST)), (x-2, y), (x, y-1), (x+2, y))
        if rng.randrange(4) == 0:
            b.dot(FLAME, (x+1, y-1))
    # Curved mine railway with bronze ties and a slag cart.
    rail = [(106, 52), (118, 45), (136, 41), (150, 35), (141, 30), (116, 28)]
    for x, y in rail:
        b.line(BRASS, (x-2, y-3), (x+3, y+4), width=2)
    for x, y in ((113, 48), (124, 44), (130, 42), (142, 39)):
        b.line(BRASS, (x-2, y-3), (x+3, y+4), width=2)
    for y in (-2, 2):
        pts = [(u, v+y) for u, v in rail]
        b.line(INK, *pts, width=2)
        b.line("#e29d5e", *pts)
    for x in (132, 141):
        b.ellipse(INK, x-2, 36, x+2, 40)
        b.dot(GOLD, (x, 38))
    b.poly(INK, (126, 28), (132, 23), (143, 24), (147, 28))
    b.poly(RED, (129, 28), (133, 25), (137, 27), (141, 24), (145, 28))
    b.line(LIGHT, (131, 27), (135, 26), (137, 27), (140, 25))
    b.poly(INK, (125, 28), (148, 28), (145, 37), (129, 37))
    b.poly(OAK, (127, 29), (146, 29), (143, 35), (130, 35))
    b.line(GOLD, (126, 28), (147, 28))
    b.line(BRASS, (128, 31), (145, 31))
    for x in (131, 142):
        b.line(SLATE, (x, 29), (x, 36))
        b.dot(SILVER, (x, 32))
    d.add_layer("heart")
    b = d.cel("heart")
    gate(b, 96, 24)
    for i, w in enumerate((16, 18, 19, 21, 22)):
        y = 34+2*i
        b.rect(INK, 96-w, y, 96+w, y+2)
        b.line(SLATE, (97-w, y), (95+w, y))
        b.line(BRASS if i<2 else RUST, (90+i, y), (103-i, y))
    b.poly(EDGE, (74, 44), (118, 44), (125, 51), (67, 51))
    b.line(BRASS, (86, 51), (96, 45), (106, 51))
    b.line(RUST, (92, 51), (96, 48), (100, 51))
    for side in (-1, 1):
        for x in (19, 38, 48, 62, 77):
            u = 96+side*x
            v = rng.randrange(5, 16)
            for y in range(v):
                b.rect(INK, u, y*2, u+2, y*2+1)
                b.dot(STEEL if side < 0 else BRASS, (u+y%2, y*2))
            b.line(INK, (u, v*2), (u+2, v*2+2), (u, v*2+5))
            b.dot(STEEL, (u+2, v*2+2))
    return d


def lantern():
    d = Drawing(24, 24, pivot=(12, 22), clip="hart-lantern")
    b = d.cel()
    b.ellipse(INK, 5, 6, 18, 22)
    b.ellipse(BRASS, 6, 7, 17, 21)
    b.ellipse(POOL, 7, 8, 16, 20)
    b.ellipse(TIDE, 8, 10, 15, 19)
    b.poly(ICE, (8, 17), (10, 13), (11, 15), (13, 10), (15, 16), (12, 19))
    b.line(GLASS, (12, 14), (11, 17), (13, 16))
    for side in (-1, 1):
        x = 12 if side>0 else 11
        b.line(INK, (x+side, 9), (x+side*7, 6), (x+side*8, 1), width=3)
        b.line(BRASS, (x+side, 9), (x+side*7, 6), (x+side*8, 1), width=2)
        b.line(GOLD, (x+side, 8), (x+side*7, 5), (x+side*8, 1))
        b.line(LIGHT, (x+side*4, 6), (x+side*3, 3))
        b.line(GOLD, (x+side*7, 5), (x+side*10, 4), (x+side*10, 2))
        b.line(GOLD, (x+side*3, 10), (x+side*5, 14), (x+side*3, 20))
        b.dot(WHITE, (x+side*5, 14), (x+side*4, 6))
    for y in (8, 20):
        b.rect(INK, 5, y, 18, y+2)
        b.line(BRASS, (6, y+1), (17, y+1))
        b.line(LIGHT, (7, y), (16, y))
    b.poly(BRASS, (8, 8), (12, 4), (15, 8), (12, 11))
    b.line(SUN, (12, 5), (12, 9))
    b.dot(WHITE, (12, 6))
    return d


def smithy():
    d = Drawing(48, 30, pivot=(24, 30), clip="smithy")
    b = d.cel()
    # Copper antlers over the old anvil. The existing hammer and fire remain visible.
    for x in (3, 24):
        b.rect(INK, x-1, 7, x+1, 25)
        b.line(BRASS, (x, 7), (x, 24))
        b.line(GOLD, (x-1, 8), (x+1, 8))
        b.line(INK, (x, 12), (13, 5), width=2)
        b.line(BRASS, (x, 12), (13, 5))
    b.rect(INK, 0, 4, 27, 7)
    b.line(GOLD, (1, 5), (26, 5))
    b.line(BRASS, (1, 6), (26, 6))
    for x in (4, 22):
        b.poly(TIDE, (x, 7), (x+4, 7), (x+4, 18), (x+2, 15), (x, 19))
        b.line(ICE, (x+1, 9), (x+3, 11), (x+1, 13))
    # Small forge lantern, with the same antlered silhouette as the full collectible.
    b.ellipse(INK, 26, 6, 39, 19)
    b.ellipse(BRASS, 27, 7, 38, 18)
    b.ellipse(TIDE, 28, 8, 37, 17)
    b.poly(ICE, (29, 15), (30, 11), (32, 13), (34, 9), (36, 15), (32, 16))
    b.line(GLASS, (32, 13), (32, 15))
    for side in (-1, 1):
        x = 33 if side > 0 else 32
        b.line(RUST, (x, 7), (x+side*6, 5), (x+side*7, 1), width=2)
        b.line(LIGHT, (x, 6), (x+side*5, 4), (x+side*6, 1))
        b.line(GOLD, (x+side*3, 5), (x+side*2, 2))
    for y in (7, 17):
        b.line(GOLD, (27, y), (38, y))
        b.dot(WHITE, (28, y), (37, y))
    return d


def kiln():
    d = Drawing(384, 416, pivot=(192, 330), clip="kiln")
    rng = random.Random(80)
    b = d.cel()
    b.rect(INK, 0, 0, 383, 415)
    for x in range(-12, 400, 18):
        for y in range(5, 283, 18):
            u = x+(y//18%2)*8
            b.rect(rng.choice((EDGE, "#232133", "#291f35", "#242937")), u, y, u+16, y+16)
            b.line("#36344a", (u+2, y+1), (u+13, y+1))
    # Pale mineral light enters high above the crucible.
    for i, col in enumerate(("#253046", "#234055", "#24546a", "#3b7180", "#6ea19e")):
        b.poly(col, (191, 8), (250-i*9, 60), (228-i*6, 125), (170+i*6, 142), (136+i*12, 83))
    for x in range(132, 246, 5):
        h = rng.randrange(42, 94)
        b.poly(rng.choice((INK, EDGE, SLATE)), (x-7, 0), (x, h), (x+9, 0))
    for i in range(30):
        x, y = rng.randrange(146, 242), rng.randrange(65, 157)
        b.dot(rng.choice((STEEL, WASH, ICE)), (x,y))
    for x in range(0, 384, 35):
        h = rng.randrange(94, 168)
        b.poly(INK, (x-42, 240), (x, h), (x+47, 243))
        b.line("#383c51", (x, h), (x-7, h+48), (x-3, h+54))
    # Receding galleries. The playable floor stays quiet below their lights.
    for x in range(2, 384, 33):
        h = rng.randrange(130, 178)
        b.rect("#2f2c42", x-15, h, x+16, 280)
        b.ellipse(INK, x-12, h+10, x+12, h+43)
        b.rect(INK, x-12, h+26, x+12, 280)
        for y in (h, h+6, h+24):
            b.line("#4d4350", (x-15, y), (x+16, y))
            b.line(INK, (x-15, y+2), (x+16, y+2))
        b.line("#6b4c49", (x-10, h+23), (x-10, h+40))
        b.line("#57494e", (x+10, h+23), (x+10, h+40))
        b.dot(GOLD, (x, h+29), (x+1, h+27))
    d.add_layer("water")
    b = d.cel("water")
    for x, y in ((18, 163), (64, 190), (119, 178), (142, 204), (238, 199), (299, 174), (363, 188)):
        wet = x<192
        palette = (POOL, "#285468", "#376879", "#448194") if wet else (ASH, OAK, RUST, BRASS)
        for i in range(15):
            col = rng.choice(palette)
            b.line(col, (x+i,y), (x+i,289))
            v = y+rng.randrange(18, 54)
            b.line(ICE if wet else FLAME, (x+i,v), (x+i,v+rng.randrange(2, 10)))
        for j in (0, 3):
            b.rect(INK, x-3, y+j, x+18, y+j+2)
            b.line(STEEL, (x-3,y+j), (x+18,y+j))
    d.add_layer("vault")
    b = d.cel("vault")
    for r, col in ((68, INK), (65, "#493746"), (61, EDGE), (55, "#54404b"), (52, INK),
                   (50, "#6e4443"), (44, "#302635"), (40, OAK), (39, INK), (32, "#5c3034"),
                   (30, "#973a32"), (22, "#ce4a2d"), (15, "#f07831")):
        b.ellipse(col, 192-r, 239-r, 192+r, 239+r)
        b.rect(col, 192-r, 239, 192+r, 284)
    for i in range(25):
        a = i*math.pi/24
        x, y = math.cos(a), math.sin(a)
        def arc(r):
            return 192+round(x*r), 239-round(y*r)
        b.line(INK, arc(43), arc(66))
        b.line("#a06850", arc(44), arc(49))
        if i%2 == 0:
            b.dot(GOLD, arc(57))
    for side in (-1, 1):
        for lateral in (47, 87, 136):
            x = 192+lateral*side
            low = 233 if lateral == 47 else 207
            b.rect(INK, x-10, low, x+10, 290)
            b.rect("#37354a", x-7, low, x+7, 290)
            b.line(BRASS, (x-7*side, low+6), (x-7*side, 273))
            b.line("#574351", (x, low+6), (x, 273))
            for y in (low, low+5, 267, 276):
                b.rect(INK, x-11, y, x+11, y+4)
                b.line("#875843", (x-10, y), (x+10, y))
                b.line("#584656", (x-9, y+1), (x+9, y+1))
                b.dot(GOLD, (x-side*9, y+1))
        # Bronze antlers hold the broken arch of the hidden workshop.
        for w, col in ((7, INK), (5, "#84423c"), (3, BRASS), (1, GOLD)):
            def p(x,y):
                return 192+side*x, y
            b.line(col, p(2, 217), p(18,205), p(28,186), p(27,164), width=w)
            b.line(col, p(24,194), p(40,188), p(47,171), p(45,154), width=max(1,w-1))
            b.line(col, p(46,174), p(55,163), p(56,151), width=max(1,w-3))
            b.line(col, p(12,210), p(14,195), p(12,185), width=max(1,w-3))
    for x in range(166, 220, 4):
        h = rng.randrange(219, 267)
        b.poly("#fb8431", (x-3,281), (x,h), (x+8,281))
        b.dot(SUN, (x,h-6))
    for x in range(166, 220, 9):
        b.line(ASH, (x,215), (x,280), width=3)
        b.line("#733632", (x+1,219), (x+1,280))
    # Keystones echo the shape of the Hart Lantern.
    for r, col in ((20, INK), (17, RUST), (15, "#58353b"), (11, GOLD), (10, ASH), (7, SUN), (4, WHITE)):
        b.poly(col, (192-r,217), (192,217-r), (192+r,217), (192,217+r))
    for i in range(8):
        y = 274+i*3
        b.rect("#271f30", 123-i*4, y, 261+i*4, y+2)
        b.line("#55404a", (123-i*4, y), (261+i*4, y))
        b.line("#9f4935", (172+i,y), (214-i,y))
        b.line("#c96538", (185+i,y), (201-i,y))
    d.add_layer("stone")
    b = d.cel("stone")
    b.rect("#242131", 0, 298, 383, 415)
    for y in range(298, 414, 6):
        w = 17 + (y-298)//4
        for x in range(-w+(w//2 if y%12 else 0), 384, w):
            col = rng.choice(("#312d3d", "#393140", "#413543", "#352e40")) if y<348 else EDGE
            b.rect(col, x, y, x+w-2, y+4)
            b.line("#55404a" if y<348 else "#393649", (x+1,y), (x+w-5,y))
            b.line(EDGE, (x+1,y+4), (x+6,y+4))
    for y in range(299, 350):
        x = rng.randrange(166,219)
        b.line(rng.choice(("#94503d", "#75403d", "#55323b")), (x,y), (x+rng.randrange(3,10),y))
        x = rng.randrange(95,134)
        b.line("#375064", (x,y), (x+rng.randrange(2,11),y))
    for side in (-1,1):
        for off, end in ((39, 220), (64, 206), (86, 229), (19, 181)):
            x = 192+side*off
            for y in range(0,end,5):
                b.rect(INK, x-2,y,x+2,y+5)
                b.line("#a4704a" if side==1 else STEEL, (x-1,y+2),(x-1,y+4))
                b.dot(SLATE,(x+1,y+1))
            b.ellipse(INK, x-3,end-3,x+3,end+3)
            b.ellipse(BRASS, x-2,end-2,x+2,end+2)
            b.dot(GOLD, (x,end))
    return d



# Fully drawn actors on the established two-texel rig. All positions are in
# native pixels. The two heels remain on y=119 while the hips carry the weight.
def plate(b, shape, face=SLATE, lip=STEEL):
    b.poly(INK, *shape)
    b.line(INK, *shape, shape[0], width=5)
    b.poly(face, *shape)
    b.line(lip, *shape[:3], width=2)


def anvil_boot(b, x, y, knee, hip, front):
    b.line(INK, hip, knee, (x, y-9), width=19)
    b.line(ASH, hip, knee, (x, y-9), width=14)
    b.line(RUST, hip, knee, (x, y-4), width=6)
    u, v = knee
    plate(b, [(u-8, v-3), (u-3, v-9), (u+7, v-5), (u+7, v+1),
              (x+7, y-6), (x-7, y-6)], SLATE if front else EDGE)
    b.line(BRASS, (u-8, v), (u-6, v+4), (u+6, v+4), width=2)
    b.line(GOLD if front else RUST, (u-7, v+1), (u-5, v+3), (u, v+3))
    b.line(STEEL, (u-3, v+6), (x-4, y-7))
    plate(b, [(x-14, y-4), (x-8, y-9), (x+7, y-9), (x+10, y), (x-14, y)], EDGE)
    b.line(BRASS, (x-13, y-2), (x+8, y-2))
    b.line(SILVER if front else STEEL, (x-12, y-6), (x-8, y-8), (x-3, y-8))


def hammer(b, grip, head, heat):
    x, y = head
    gx, gy = grip
    theta = math.atan2(gy-y, gx-x)
    u, v = math.cos(theta), math.sin(theta)
    def p(i, j):
        return x+round(i*u-j*v), y+round(i*v+j*u)
    end = gx+round(15*u), gy+round(15*v)
    b.line(INK, head, end, width=9)
    b.line(BRASS, head, end, width=5)
    b.line(ASH, head, end, width=2)
    for i in range(10, int(math.hypot(gx-x, gy-y)), 5):
        b.line(GOLD, p(i, -2), p(i+1, 2))
    plate(b, [p(-10,-12), p(-7,-15), p(7,-15), p(10,-11), p(8,10), p(11,14),
              p(7,15), p(-8,15), p(-11,13), p(-8,10)], EDGE)
    b.poly(SLATE, p(-9,-12), p(6,-12), p(5,11), p(-8,11))
    for j in (-13, 9):
        b.poly(BRASS, p(-9,j), p(8,j), p(10,j+4), p(-10,j+4))
        b.line(LIGHT, p(-8,j), p(8,j), width=2)
        b.line(RUST, p(-8,j+3), p(8,j+3))
        b.line(WHITE, p(-6,j), p(-3,j))
    b.line(STEEL, p(-8,-9), p(-8,8))
    b.line(INK, p(6,-8), p(6,8))
    for r, col in ((7, INK), (5, RED if heat else BRASS), (3, LIGHT if heat else GOLD)):
        b.poly(col, p(-r,0), p(0,-r-1), p(r,0), p(0,r+1))
    b.line(WHITE, p(0,-2), p(0,2))


def smith_helmet(b, x, y, phase, dark):
    def p(u,v):
        return x+u,y+v
    # Short swept antler tines emerging from a soot-black visor.
    for sign in (-1, 1):
        limb = [p(sign*9,-4), p(sign*16,-9), p(sign*17,-16), p(sign*14,-21)]
        b.line(INK, *limb, width=6)
        b.line(BRASS, *limb, width=3)
        b.line(GOLD, *limb)
        b.line(BRASS, p(sign*17,-12), p(sign*21,-16), p(sign*20,-20), width=2)
        b.dot(LIGHT, p(sign*20,-20), p(sign*14,-21))
    plate(b, [p(-15,-4),p(-12,-11),p(-5,-15),p(6,-14),p(13,-9),p(15,1),
              p(9,12),p(-7,13),p(-14,6)], SLATE)
    b.poly(EDGE,p(3,-13),p(12,-7),p(14,0),p(9,11),p(3,8))
    b.line(SILVER, p(-13,-9),p(-6,-14),p(0,-14))
    for i in (-9,0,9):
        b.line(RUST,p(i,-4),p(i-1,-10),width=2)
        b.dot(GOLD,p(i,-9))
    b.poly(INK,p(-15,-2),p(6,0),p(12,-3),p(9,8),p(2,13),p(-10,10))
    b.line(GOLD,p(-15,-4),p(6,-2),p(13,-5), width=2)
    b.line(WHITE,p(-14,-4),p(-7,-3))
    if not dark:
        b.line(RED,p(-14,0),p(-5,2),p(6,1), width=4)
        b.line(LIGHT,p(-14,0),p(-6,2),p(6,1), width=2)
        b.line(WHITE,p(-12,0),p(-8,1))
        for i in (-11,-5,-2,1,4):
            b.line(FLAME,p(i,5),p(i+1,8+(i+phase)%4))
    b.poly(STEEL,p(-9,-11),p(-5,-12),p(-6,7),p(-8,8))
    b.line(GOLD,p(-9,-10),p(-9,6))
    b.poly(BRASS,p(6,2),p(13,-1),p(10,9),p(5,13))
    b.dot(WHITE,p(8,4),p(9,4))


def smith_chest(b, x, y, phase, dark):
    def p(u,v):
        return x+u,y+v
    plate(b, [p(-23,-19),p(1,-26),p(25,-19),p(19,5),p(15,19),p(-14,19),p(-22,1)], EDGE)
    # Double doors of the living furnace, with three molten louvers.
    b.poly(RUST,p(-18,-10),p(4,-16),p(16,-3),p(7,13),p(-12,14),p(-20,5))
    b.ellipse(INK, x-18, y-13, x+11, y+14)
    b.ellipse(COAL if not dark else EDGE, x-16, y-11, x+9, y+12)
    if not dark:
        for i in range(-13,10,5):
            h = 4+(phase+i)%5
            b.poly(FLAME, p(i,7),p(i+1,-h),p(i+4,2),p(i+6,-2),p(i+6,7))
            b.line(SUN,p(i+2,1),p(i+2,7),width=2)
    for i in range(-12,10,6):
        b.line(INK,p(i,-10),p(i,9),width=3)
        b.line(RUST,p(i+1,-5),p(i+1,6))
    b.line(BRASS,p(-20,-8),p(-5,-14),p(14,-7),width=3)
    b.line(GOLD,p(-19,-8),p(-5,-13),p(10,-9))
    b.line(BRASS,p(-18,8),p(-6,13),p(10,9),width=3)
    b.line(GOLD,p(-14,8),p(-6,11),p(7,9))
    for i in (-16,-7,4,9):
        b.dot(SILVER,p(i,10))
    for i in range(-13,10,5):
        b.dot(GOLD,p(i, 9+(i//3)%2))
        if not dark:
            b.dot(LIGHT,p(i+1, 4+(i+phase)%3))


def fist(b,x,y):
    b.ellipse(INK,x-10,y-9,x+9,y+8)
    b.ellipse(SLATE,x-8,y-7,x+7,y+6)
    for i in range(-7,6,4):
        b.rect(INK,x+i,y-5,x+i+3,y+4)
        b.rect(BRASS,x+i,y-4,x+i+2,y+2)
        b.line(GOLD,(x+i,y-3),(x+i+1,y-4))
        b.line(OAK,(x+i,y),(x+i+2,y))
    b.line(SILVER,(x-7,y-5),(x-3,y-7),(x+3,y-7))


def smith_arm(b, shoulder, elbow, hand):
    b.line(INK, shoulder, elbow, hand, width=21)
    b.line(ASH, shoulder, elbow, hand, width=16)
    b.line(RUST, shoulder, elbow, hand, width=9)
    b.line(SLATE, shoulder, elbow, hand, width=6)
    x,y = elbow
    b.ellipse(INK,x-12,y-11,x+11,y+10)
    b.ellipse(STEEL,x-10,y-9,x+9,y+8)
    b.ellipse(EDGE,x-9,y-7,x+9,y+8)
    b.ellipse(RUST,x-6,y-5,x+6,y+5)
    b.ellipse(SLATE,x-4,y-3,x+4,y+3)
    b.line(GOLD,(x-4,y-2),(x-1,y-4),(x+2,y-4))
    u,v = hand
    x,y = (x+u)//2, (y+v)//2
    b.ellipse(INK,x-10,y-10,x+10,y+10)
    b.ellipse(BRASS,x-9,y-9,x+9,y+8)
    b.ellipse(EDGE,x-7,y-6,x+7,y+7)
    b.line(LIGHT,(x-7,y-5),(x-3,y-8),(x+3,y-8))


def pauldron(b,x,y):
    def p(u,v):
        return x+u,y+v
    # Riveted bronze over slate steel, one recess cut by the copper rim light.
    plate(b, [p(-13,-6),p(-7,-13),p(4,-14),p(14,-8),p(17,2),p(12,11),
              p(-4,8),p(-12,4)],SLATE)
    b.poly(EDGE,p(-6,-1),p(3,-11),p(12,-6),p(15,2),p(9,7),p(-2,6))
    b.line(SILVER,p(-11,-9),p(-7,-13),p(2,-14))
    b.line(BRASS,p(-13,-4),p(-6,1),p(16,3),width=3)
    b.line(LIGHT,p(-13,-5),p(-6,0),p(12,2))
    b.line(RUST,p(-11,4),p(-5,7),p(11,10))
    for u,v in ((-6,-6),(2,-9),(10,-5),(6,6),(-3,4)):
        b.ellipse(BRASS,x+u-1,y+v-1,x+u+1,y+v+1)
        b.dot(WHITE,p(u,v-1))


def hollow_smith(b, f):
    # Torso, shoulder, elbow, near hand and hammer head. The left foot takes the
    # strike, the trailing knee buckles when the empty armour loses its flame.
    poses = (
        (68,61, 93,49, 98,73, 71,79, 24,81),
        (68,60, 94,48, 98,72, 71,78, 24,79),
        (68,59, 94,47, 98,71, 72,77, 25,78),
        (68,60, 93,48, 98,72, 71,78, 24,79),
        (72,64, 98,53, 98,73, 68,72, 24,45),
        (76,62, 101,48, 106,63, 79,56, 95,19),
        (58,69, 83,55, 74,78, 54,91, 18,99),
        (57,73, 80,62, 70,83, 55,97, 18,101),
        (64,65, 89,54, 95,77, 63,87, 21,96),
        (73,63, 98,50, 103,71, 73,82, 27,91),
        (70,66, 94,54, 99,76, 70,85, 23,95),
        (67,69, 90,56, 95,81, 64,89, 19,100),
        (65,78, 86,66, 94,91, 62,99, 18,101),
        (65,89, 86,81, 98,104, 65,104, 18,102),
        (66,93, 88,98, 103,107, 70,106, 18,100),
    )
    x,y,s,t,u,v,g,h,a,z = poses[f]
    collapsed = f>=12
    dark = f>=13
    anvil_boot(b, 47,117, (x-22,min(106,y+31)), (x-9,y+16), False)
    anvil_boot(b, 89,117, (x+20,min(107,y+34)), (x+10,y+16), True)
    ox = x + (4 if f in (4,5) else -4 if f in (6,7) else 0)
    hem = min(116,y+44)
    plate(b, [(x-17,y+10),(x+4,y+8),(x+17,y+12),(ox+18,hem-5),(ox+2,hem),
              (ox-20,hem-3)],OAK,RUST)
    for i in (-13,0,13):
        b.line(ASH,(x+i,y+14),(ox+i,hem-4),width=2)
        b.line(BRASS,(x+i-1,y+14),(ox+i-1,hem-4))
    b.line(BRASS,(ox-18,hem-6),(ox+1,hem-3),(ox+16,hem-7))
    b.line(GOLD,(ox-6,hem-14),(ox-1,hem-8),(ox+4,hem-14))
    if not collapsed:
        for i in (-13, -9, 7, 11):
            b.line(RUST,(x+i,y+18),(ox+i,hem-9))
        b.line(INK,(x-18,y+15),(x+18,y+15),width=5)
        b.line(BRASS,(x-18,y+14),(x+18,y+14),width=2)
        for i in (-13, -8, 8, 13):
            b.dot(LIGHT,(x+i,y+15))
        b.rect(RUST,x-5,y+12,x+4,y+19)
        b.rect(GOLD,x-4,y+13,x+3,y+18)
        b.rect(EDGE,x-3,y+14,x+2,y+17)
    far_hand = ((g*2+a)//3, (h*2+z)//3)
    far_shoulder = (x-20,y-12)
    smith_arm(b,far_shoulder,(x-28,min(105,y+10)),far_hand)
    pauldron(b,*far_shoulder)
    smith_chest(b,x,y,f,dark)
    smith_helmet(b,x-8,y-29+(7 if collapsed else 0),f,dark)
    smith_arm(b,(s,t),(u,v),(g,h))
    pauldron(b,s,t)
    hammer(b,(g,h),(a,z),4<=f<=7)
    fist(b,*far_hand)
    fist(b,g,h)
    if f in (6,7):
        for i in range(8):
            u,v=6+i*5,103-(i*7+f)%18
            b.line(GOLD,(u,v),(u+3,v+4))
            b.dot(WHITE,(u,v))
        b.line(FLAME,(3,117),(14,114),(25,116),(32,114))
    if f>=12:
        for i in range(9):
            u,v=24+i*9,88-((i*13+f*7)%29)
            b.dot(FLAME if i%2 else BRASS,(u,v))
            b.dot(GOLD,(u,v+1))


def cinder_mite(b, f):
    # A six-legged smelter beetle. The rear pair folds for the pounce.
    x = (67,67,66,67,72,76,51,53,60,74,70,69,67,65,65)[f]
    y = (93,92,91,92,96,98,84,93,97,96,94,97,100,101,103)[f]
    spread = (1,0,1,0,-3,-5,4,3,1,0,1,1,0,-3,-7)[f]
    hot = 4 <= f <= 7
    dead = f >= 12
    for side in (-1, 1):
        for j in range(3):
            u = x + (j-1)*12
            toe = 66+(j-1)*(27+spread)+side*4
            knee = u+(j-1)*11+side*5, min(113, y+(0 if dead else 6))
            foot = toe, 117 if side==1 else 115
            b.line(INK, (u,y+2), knee, foot, width=5)
            b.line(RUST, (u,y+2), knee, (toe,foot[1]-2), width=3)
            if side > 0:
                b.line(INK, (toe,117), (toe-2,119), (toe+2,119))
            b.line(BRASS if side==1 else OAK, (u-2,y+2), (knee[0]-1,knee[1]-1), (toe-1,foot[1]-3))
            b.ellipse(INK, knee[0]-4,knee[1]-4,knee[0]+3,knee[1]+4)
            b.ellipse(SLATE, knee[0]-3,knee[1]-3,knee[0]+2,knee[1]+2)
            b.dot(GOLD, (knee[0]-1,knee[1]-2))
        if side > 0:
            continue
        b.ellipse(INK,x-24,y-16,x+28,min(119,y+17))
        b.ellipse(RUST,x-18,y-13,x+26,min(117,y+12))
        b.line(GOLD,(x-13,y+8),(x+18,y+7),width=2)
        for i in range(3,-1,-1):
            u, v = x-15+i*9, y-15+abs(i-1)*2+(6 if dead else 0)
            plate(b,[(u-5,v+6),(u,v),(u+6,v+1),(u+12,v+12),(u+9,v+19),(u-3,v+17)],EDGE)
            b.line(COAL if dead else FLAME,(u+7,v+1),(u+8,v+9),(u+5,v+12),(u+8,v+16),width=2)
            if not dead:
                b.line(SUN if hot else GOLD,(u+7,v+7),(u+5,v+11))
                b.poly(INK,(u,v+2),(u+8,v-7),(u+7,v+4))
                b.line(STEEL,(u,v+1),(u+7,v-6))
                b.dot(FLAME,(u+5,v-3))
    u,v=x-21,y+1
    b.ellipse(INK,u-14,v-10,u+11,v+11)
    b.ellipse(SLATE,u-11,v-9,u+9,v+6)
    b.poly(EDGE,(u-8,v-1),(u,v-7),(u+10,v-5),(u+8,v+5),(u-10,v+7))
    b.line(BRASS,(u-11,v-4),(u-5,v-8),(u+5,v-7),width=2)
    for i in range(3):
        q = u-10+i*5
        b.ellipse(INK,q-2,v-2,q+2,v+2)
        if not dead:
            b.ellipse(FLAME,q-1,v-1,q+1,v+1)
            b.dot(WHITE,(q,v))
    for j in (0,1):
        a = u-8+j*9
        z = v+(8 if j else 5)
        length = 16 if f in (5,6) else 7
        b.poly(INK,(a+3,z-3),(a-5,z-5),(a-length,z),(a-length,z+7),(a-4,z+3))
        b.line(BRASS,(a-3,z-3),(a-length+1,z),(a-length,z+5))
        b.dot(LIGHT,(a-length+1,z))
    if not dead:
        b.line(INK,(u-4,v-8),(u-14,v-16),(u-16,v-14),width=3)
        b.line(BRASS,(u-4,v-8),(u-14,v-16),(u-16,v-14))
        b.dot(GOLD,(u-14,v-16))


def bellows_wight(b, f):
    x = (68,68,67,68,72,76,57,59,64,76,72,68,68,70,73)[f]
    y = (57,54,52,54,55,50,59,61,60,59,61,64,75,81,84)[f]
    dead = f>=12
    # Ragged hems are drawn individually. Wisps lift without rotating the body.
    for i in range(5):
        u = x-18+8*i
        end = min(117,y+49+(i*7+f)%11)
        tip = u+6+round(5*math.sin(f*1.6+i))
        b.poly(INK,(u-7,y+6),(u+9,y+8),(tip+5,end-10),(tip,end),(tip-9,end-14))
        b.poly(POOL,(u-5,y+5),(u+7,y+8),(tip+2,end-12),(tip,end-3),(tip-7,end-15))
        b.line(TIDE,(u-2,y+18),(tip-5,end-12),(tip,end-4),width=2)
        b.dot(WASH,(tip,end-2))
    plate(b, [(x-22,y+6),(x-10,y-7),(x+16,y-4),(x+24,y+12),(x+16,y+29),(x-14,y+26)],POOL,WASH)
    # Bronze ribs open like a concertina to draw a breath.
    for i in range(4):
        v = y+6+i*5
        b.line(INK,(x-14,v),(x-3,v+4),(x+13,v),width=4)
        b.line(BRASS,(x-14,v),(x-3,v+4),(x+13,v),width=2)
        if not dead:
            b.line(ICE,(x-10,v-1),(x-3,v+1),(x+8,v-1))
    u,v = x-5,y-10
    plate(b, [(u-20,v+2),(u-9,v-17),(u+7,v-22),(u+3,v-17),(u+16,v-12),
              (u+22,v+11),(u+11,v+20),(u-4,v+12),(u-22,v+19)],TIDE,WASH)
    b.poly(POOL,(u-6,v-13),(u+12,v-8),(u+15,v+11),(u+5,v+15),(u-17,v+10))
    b.ellipse(INK,u-15,v-8,u+8,v+12)
    b.line(BRASS,(u-19,v+4),(u-6,v-10),(u+7,v-7),(u+11,v+8),width=2)
    b.line(ICE,(u-18,v+1),(u-7,v-11),(u+3,v-10))
    if not dead:
        b.line(ICE,(u-12,v-1),(u-7,v+1),width=2)
        b.line(ICE,(u-3,v+1),(u+3,v-1),width=2)
        b.dot(GLASS,(u-9,v),(u,v))
    b.poly(BRASS,(u-12,v+5),(u-5,v+3),(u+3,v+5),(u-2,v+12),(u-8,v+12))
    for i in (-8,-5,-2):
        b.line(OAK,(u+i,v+6),(u+i,v+10))
    # A real two-board bellows, pinched shut on the spell contact.
    x1, y1 = x-23,y+24
    gap = (8,9,10,9,13,16,3,4,6,6,7,5,4,3,2)[f]
    b.line(INK,(x+16,y+6),(x+21,y+21),(x+8,y1-gap),width=11)
    b.line(TIDE,(x+16,y+6),(x+21,y+21),(x+8,y1-gap),width=7)
    b.poly(OAK,(x1,y1),(x1+30,y1-gap),(x1+30,y1+gap))
    for j in range(4):
        b.line(RUST,(x1+10+j*5,y1-gap//2),(x1+10+j*5,y1+gap//2),width=2)
    for dy in (-gap,gap):
        b.line(INK,(x1-13,y1),(x1,y1),(x1+33,y1+dy),width=5)
        b.line(BRASS,(x1-13,y1),(x1,y1),(x1+33,y1+dy),width=3)
        b.line(GOLD,(x1-13,y1-1),(x1,y1-1),(x1+31,y1+dy-1))
        u,v = x1+29,y1+dy
        b.ellipse(INK,u-5,v-4,u+5,v+4)
        for j in (-3,0,3):
            b.line(STEEL,(u+j,v-2),(u+j,v+2),width=2)
            b.dot(SILVER,(u+j,v-2))
    for j in (-16, 11):
        u=x+j
        b.line(BRASS, (u,y-2), (u-2,y+3), (u+1,y+5))
        b.dot(LIGHT, (u-1,y+3))
    if not dead:
        if f in (5,6,7):
            for i in (-1,0,1):
                b.line(WASH,(x1-13,y1),(x1-19,y1+i*3),(x1-27,y1+i*6),width=3)
                b.line(GLASS,(x1-13,y1),(x1-19,y1+i*3),(x1-27,y1+i*6))
        b.ellipse(ICE,x1-15,y1-2,x1-11,y1+2)


def slagbound_guard(b, f):
    x = (74,74,73,74,78,79,63,64,69,81,77,73,71,72,73)[f]
    y = (64,63,62,63,66,64,69,72,68,67,69,73,78,81,84)[f]
    dark = f>=13
    anvil_boot(b, 57,117,(x-20,min(106,y+31)),(x-10,y+12),False)
    anvil_boot(b, 91,117,(x+15,min(107,y+30)),(x+10,y+12),True)
    plate(b,[(x-18,y-9),(x,y-17),(x+18,y-14),(x+17,y+32),(x-12,y+27)],SLATE)
    b.poly(OAK,(x-13,y+4),(x+12,y+2),(x+15,y+30),(x-10,y+21))
    b.line(BRASS,(x+9,y+5),(x+11,y+25),(x+4,y+22))
    # Closed, slotted helm with a cooling crest.
    u,v = x-5,y-27
    b.poly(INK,(u-9,v-5),(u+6,v-19),(u+17,v-17),(u+21,v-5))
    b.poly(COAL,(u-8,v-7),(u+5,v-17),(u+14,v-16),(u+19,v-8))
    b.line(RED,(u-7,v-8),(u+5,v-17),(u+13,v-16))
    plate(b,[(u-15,v-3),(u-7,v-12),(u+4,v-12),(u+12,v-7),(u+12,v+12),
             (u-4,v+17),(u-13,v+9)],EDGE)
    b.line(BRASS,(u-14,v-1),(u+4,v-3),(u+11,v-1),width=3)
    b.line(INK,(u-14,v+2),(u+3,v),width=4)
    if not dark:
        b.line(FLAME,(u-13,v+2),(u+2,v),width=2)
        b.dot(WHITE,(u-9,v+2),(u-6,v+1))
    for i in (-10,-7,-4,-1):
        b.line(STEEL,(u+i,v+5),(u+i+1,v+10))
    pauldron(b,x+12,y-8)
    b.line(INK,(x+18,y+5),(x+22,y+21),(x+13,y+26),width=12)
    b.line(BRASS,(x+17,y+5),(x+20,y+19),(x+12,y+25),width=6)
    b.line(STEEL,(x+16,y+5),(x+19,y+19),width=3)
    fist(b,x+12,y+25)
    # Bash with a molten tower shield. The base never slides through the floor.
    x += -30 if f in (6,7) else -15
    y = min(87,y+13)
    for k,c in ((0,INK),(2,BRASS),(4,SLATE),(6,EDGE)):
        b.poly(c,(x-24+k,y-20+k),(x-4,y-30+k),(x+20-k,y-22+k),
               (x+20-k,y+12),(x-3,y+32-k),(x-24+k,y+15))
    b.line(GOLD,(x-22,y-18),(x-4,y-28),(x+18,y-20))
    b.line(STEEL,(x-19,y-16),(x-4,y-25),(x+15,y-17))
    if not dark:
        for i in (-1,1):
            b.line(RED,(x-3,y),(x+i*11,y-7),(x+i*10,y-13),(x+i*15,y-17),width=3)
            b.line(GOLD,(x-3,y),(x+i*11,y-7),(x+i*10,y-13),(x+i*15,y-17))
            b.line(BRASS,(x-4,y+19),(x+i*12,y+9))
    b.ellipse(INK,x-15,y-10,x+8,y+12)
    b.ellipse(RUST,x-13,y-8,x+6,y+10)
    b.ellipse(EDGE,x-11,y-6,x+4,y+8)
    b.poly(GOLD if not dark else ASH,(x-8,y+1),(x-4,y-5),(x+1,y+1),(x-4,y+7))
    b.line(WHITE if not dark else SLATE,(x-4,y-3),(x-4,y+1))


def monster(silhouette):
    # Five attack beats include the wind-up, lift, contact, low follow-through
    # and recovery. Final cell is the original silhouette under a contact flash.
    name = silhouette.__name__.replace("_", "-")
    durations = [600]*4 + [250, 190, 110, 150, 280, 90, 110, 95, 105, 115, 115, 50]
    d = Drawing(128, 128, count=16, pivot=(64,120), clip=name, loop=False)
    for i, duration in enumerate(durations):
        b = d.cel("ink", i)
        if i < 15:
            silhouette(b, i)
        else:
            b.image.paste("#ffedc5", (0,0,128,128), d.flatten(9).getchannel("A"))
        d.frames[i].ms = duration
        left, top, right, floor = d.flatten(i).getbbox()
        assert 0 < left < right < 128 and top > 0, (name, i, left, top, right)
        assert floor == 120 if name != "bellows-wight" else floor < 120, (name, i, floor)
        if name != "bellows-wight":
            d.frames[i].contacts = {"ground": (64,120)}
        if i == 6:
            d.frames[i].events = ["impact"]
    return d


def enemy_preview(actor, out):
    sheet = Image.new("RGBA", (512,512), "#273349")
    for i in range(16):
        sheet.alpha_composite(actor.flatten(i), (128*(i%4),128*(i//4)))
    sheet.save(out / (actor.clip + "-proof.png"))
    sheet.resize((1024,1024),Image.Resampling.NEAREST).save(out / (actor.clip + "-detail.png"))
    frames = [actor.flatten(i) for i in range(15)]
    frames[0].save(out / (actor.clip + ".webp"), save_all=True, append_images=frames[1:],
                   duration=[f.ms for f in actor.frames[:15]], lossless=True, loop=0)


def publish(image, packaged, args):
    if args.ship:
        packaged.parent.mkdir(exist_ok=True, parents=True)
        image.save(packaged, optimize=True)
    if args.check or args.ship:
        with Image.open(packaged) as shipped:
            assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), packaged
    return image.width*image.height*4


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="buried-forge-"))
    lamp = lantern()
    out.mkdir(exist_ok=True, parents=True)
    actors = [monster(painter) for painter in (hollow_smith, cinder_mite, bellows_wight, slagbound_guard)]
    for actor in actors:
        enemy_preview(actor, out)
    total = 0
    for doc in (routes(), lamp, smithy(), kiln(), *actors):
        name = doc.clip
        cols = 4 if doc in actors else doc.count
        doc.save(out / name, sheets=(cols, doc.count//cols))
        dest = out / (name+"-atlas")
        meta = export(doc, dest, columns=cols, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        file = name+".png"
        with Image.open(dest / file) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][name]["frames"]):
            assert frame["rect"] == [doc.width*(i%cols), doc.height*(i//cols), doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        if doc in actors:
            total += publish(image, PUBLIC / "refined-pixel/enemies" / (name.replace("-", "_")+"-v1.png"), args)
            if name == "hollow-smith":
                total += publish(image.crop((0,0,512,128)), PUBLIC / "buried-forge" / file, args)
        else:
            image.resize((image.width*4, image.height*4), Image.Resampling.NEAREST).save(out / file)
            total += publish(image, PUBLIC / "buried-forge" / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
