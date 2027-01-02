"""Legendary Encounters. Eight Greenfields stories in Wet Pixels.

python -B tools/art/legendary.py [--ship | --check] [--proof PATH]
"""
import argparse
from pathlib import Path
import random
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/buried-forge"
INK, EDGE, SLATE, STEEL, SILVER = "#111926", "#222740", "#404461", "#687798", "#b2c7d7"
ASH, OAK, RUST, BRASS = "#392434", "#68333a", "#995040", "#cb7c48"
GOLD, LIGHT, WHITE = "#f4ad52", "#ffcf70", "#fff4b6"
SEA = "#4d97c4"
POOL, TIDE, WASH, ICE, GLASS = "#1d3145", "#22536a", "#33899b", "#79d7d1", "#d9ffff"
COAL, RED, FLAME, SUN = "#871f32", "#d63c2b", "#ff7335", "#ffec82"
LEAF, MOSS, FERN = "#aeb764", "#697a56", "#3a5549"


def moon(b, x, y, red=False, radius=12):
    palette = (COAL, RED, FLAME, LIGHT) if red else (BRASS, GOLD, LIGHT, WHITE)
    for i, c in enumerate(palette):
        r = radius-i
        b.ellipse(c, x-r, y-r, x+r, y+r)
    if red:
        b.ellipse(RED, x-radius+3, y-radius+1, x+radius-1, y+radius-4)
        b.ellipse(COAL, x-4, y-6, x+1, y-2)
        b.ellipse(COAL, x+4, y, x+7, y+3)
        b.dot(FLAME, (x-2,y+2),(x+3,y-5),(x-6,y-2))


def mill(b, x, y):
    b.poly(INK,(x-7,y),(x-4,y-8),(x+3,y-8),(x+6,y))
    b.rect(OAK,x-4,y-7,x+2,y)
    b.poly(INK,(x-8,y-7),(x-1,y-14),(x+6,y-7))
    b.line(BRASS,(x-8,y-7),(x-1,y-14),(x+4,y-9))
    b.line(GOLD,(x-3,y-5),(x-3,y-3),width=2)
    b.dot(WHITE,(x-3,y-5),(x+1,y-3))
    for u,v in ((7,-5),(5,7),(-7,5),(-5,-7)):
        b.line(INK,(x,y-9),(x+u,y-9+v),width=2)
        b.line(RUST,(x+u//2,y-9+v//2),(x+u,y-9+v))
        b.dot(BRASS,(x+u,y-9+v))
    b.dot(LIGHT,(x,y-9))


def field(d, row):
    rng = random.Random(75+row)
    b = d.cel("ink", row)
    skies = (
        ("#35445e", "#725776", "#b37272", "#eea06d", "#ffd58a"),
        ("#2c455d", "#546579", "#94808d", "#d58e76", "#fec27f"),
        ("#151832", "#262947", "#3c4165", "#69567b", "#b88086"),
        ("#252f47", "#444866", "#8d5871", "#b96858", "#fa9c50"),
        ("#252742", "#35395b", "#615671", "#976177", "#d97b6d"),
        ("#261935", "#421930", "#7c2739", "#a43639", "#ce4b32"),
        ("#212442", "#343659", "#565276", "#a56775", "#e7a070"),
        ("#142138", "#243a53", "#365371", "#415672", "#89718a"),
    )
    for i, c in enumerate(skies[row]):
        b.rect(c, 0, i*5, 159, min(39,i*5+5))
    if row==5:
        moon(b, 82, 14, True, 13)
    elif row in (0,1,3,6):
        moon(b, 57 if row in (0,6) else 107, 17, False, 6)
    for i in range(24):
        x,y = rng.randrange(160),rng.randrange(17)
        if row != 5 or abs(x-82)>14:
            b.dot(rng.choice((SILVER, GOLD, SLATE)), (x,y))
    for j in range(13):
        x,y = rng.randrange(160),rng.randrange(1,20)
        if 62<x<95 and row==5:
            continue
        b.line(skies[row][max(0,y//5-1)], (x,y), (x+rng.randrange(5,20),y))
    for i in range(13):
        x = i*13 + rng.randrange(14)
        y = rng.randrange(11,23) if abs(x-80)>30 else 21
        b.poly(SLATE,(x-24,28),(x,y),(x+23,28))
        b.poly(STEEL,(x-6,y+5),(x,y),(x+4,y+3),(x+1,y+2),(x-2,y+5))
    b.rect(POOL, 0, 24, 159, 39)
    for x in range(0,160,2):
        y = rng.randrange(13,25) if abs(x-80)>39 else rng.randrange(21,27)
        b.poly(EDGE,(x-4,28),(x,y),(x+4,28))
        if x%4==0:
            b.dot(BRASS,(x,y+3))
    mill(b, 125 if row in (0,2,4,6) else 35, 27)
    for y in range(28,40):
        b.line("#2e3846" if y<34 else "#202934",(0,y),(159,y))
        for _ in range(11):
            x = rng.randrange(160)
            b.line(rng.choice((SLATE, FERN, ASH)),(x,y),(x+rng.randrange(2,7),y))
    b.ellipse(INK, 52, 31, 111, 37)
    if row==5:
        b.line(INK,(56,32),(78,25),(101,30),width=2)
    dashes = d.cel("edges",row)
    for side in (-1, 1):
        tree = 80+side*rng.randrange(63,73)
        if row in (1, 5, 6):
            # Ancient megaliths, tipped and crumbling in the pasture.
            color = WASH if row==6 else RUST
            x = tree-20*side
            dashes.poly(INK,(x-8,34),(x-3,18),(x+5,16),(x+7,34))
            dashes.poly(SLATE,(x-6,32),(x-2,19),(x+3,18),(x-1,31))
            dashes.line(STEEL,(x-3,20),(x+3,18))
            dashes.line(color,(x,21),(x-3,23),(x,25))
            dashes.line(FERN,(x-3,19),(x-2,17),(x+4,17))
        dashes.line(INK,(tree,31),(tree-side*3,11),(tree-10*side,2),width=5)
        dashes.line(INK,(tree,22),(tree-17*side,10),(tree-32*side,8),width=2)
        dashes.line(SLATE,(tree-side*3,29),(tree-side*4,20),(tree-10*side,16))
        for i in range(30):
            u,v = tree-side*rng.randrange(-17,32),rng.randrange(-5,9)
            if row in (2,5,7):
                v -= 4
            dashes.ellipse(INK if i<16 else "#182937",u-8,v-3,u+7,v+5)
            if i>=24:
                dashes.line(FERN,(u,v+4),(u+3,v+4))
        for i in range(45):
            u = 80+side*rng.randrange(31,83)
            y = rng.randrange(29 if abs(u-80)>54 else 35,41)
            dashes.line(INK,(u,y),(u+side,40))
            dashes.line(FERN,(u,y),(u+side,y+3))
            if i%7==0:
                dashes.dot(GOLD if i%2 else LEAF,(u,y-1))
        if row in (0, 3, 4):
            # Pasture fencing. The closest rail catches the light from the road.
            x = tree-18*side
            dashes.line(INK,(x,28),(x+side*35,24),width=4)
            dashes.line(BRASS,(x,26),(x+side*35,22))
            for u in (x,x+side*19):
                dashes.line(INK,(u,21),(u+side,36),width=5)
                dashes.line(RUST,(u-side*2,22),(u-side,32))
                dashes.line(BRASS,(u-2,20),(u+2,20))
        elif row == 7:
            for j in range(7):
                x = tree-side*rng.randrange(-8,23)
                y = rng.randrange(26,37)
                dashes.line(WASH,(x,y),(x+2,y))
                dashes.dot(ICE,(x+1,y-1))


def wagon(b, x, y, icon=False):
    for u in (-7, 7):
        r = 3 if icon else 5
        b.ellipse(INK,x+u-r,y-r,x+u+r,y+r)
        b.ellipse(BRASS,x+u-r+1,y-r+1,x+u+r-1,y+r-1)
        b.ellipse(ASH,x+u-r+2,y-r+2,x+u+r-2,y+r-2)
        b.line(GOLD,(x+u-r+1,y),(x+u+r-1,y))
        b.line(GOLD,(x+u,y-r+1),(x+u,y+r-1))
        b.dot(WHITE,(x+u,y))
    b.rect(INK,x-10,y-12,x+10,y-3)
    b.rect(RUST,x-9,y-9,x+9,y-4)
    for i in range(-9,10,3):
        b.line(OAK,(x+i,y-8),(x+i,y-4))
    b.line(LIGHT,(x-9,y-4),(x+9,y-4))
    b.poly(ASH,(x-11,y-9),(x-9,y-16),(x-5,y-19),(x+5,y-19),(x+10,y-15),(x+11,y-9))
    b.poly(GOLD,(x-10,y-10),(x-8,y-16),(x-4,y-18),(x+5,y-18),(x+9,y-15),(x+10,y-10))
    for i in (-6,0,6):
        b.line(RUST,(x+i,y-17),(x+i,y-10),width=2)
        b.line(WHITE,(x+i+1,y-16),(x+i+1,y-11))
    b.rect(COAL,x-4,y-9,x+3,y-3)
    b.poly(LIGHT,(x-2,y-6),(x,y-8),(x+2,y-6),(x,y-4))
    b.dot(WHITE,(x,y-6))


def giant(b,x,y):
    # A moss-clad stone sleeper with a heavy brow and half-buried granite ear.
    b.poly(INK,(x-11,y+4),(x-10,y-5),(x-3,y-10),(x+6,y-10),(x+10,y-3),
           (x+10,y+5),(x+5,y+10),(x-7,y+10))
    b.poly(SLATE,(x-10,y+4),(x-8,y-4),(x-3,y-9),(x+5,y-9),(x+9,y-3),
           (x+7,y+4),(x+2,y+8),(x-6,y+8))
    b.poly(STEEL,(x-7,y-4),(x-4,y-7),(x+4,y-6),(x+7,y-2),(x+2,y),(x-6,y))
    b.line(SILVER,(x-7,y-4),(x-3,y-6),(x+2,y-6))
    b.line(INK,(x-8,y),(x-5,y+1),(x-3,y),(x,y+1),(x+4,y))
    b.line(GOLD,(x-7,y),(x-5,y))
    b.line(GOLD,(x+1,y),(x+3,y))
    b.poly(STEEL,(x-3,y-1),(x-5,y+4),(x-1,y+4))
    b.line(SILVER,(x-4,y),(x-5,y+4),(x-3,y+4))
    b.line(INK,(x-6,y+6),(x+1,y+6))
    b.line(STEEL,(x-5,y+7),(x-1,y+7))
    b.line(EDGE,(x+4,y-6),(x+2,y-4),(x+4,y-2))
    b.ellipse(EDGE,x+6,y-2,x+10,y+4)
    b.line(STEEL,(x+6,y),(x+8,y-1),(x+9,y+2))
    for u,v in ((-7,-7),(-4,-9),(1,-8),(5,-7),(8,-4),(-9,4),(-6,8)):
        b.ellipse(FERN,x+u-2,y+v-1,x+u+2,y+v+2)
        b.line(MOSS,(x+u-2,y+v),(x+u+1,y+v))
        b.dot(LEAF,(x+u,y+v-1))


def meteor(b,x,y):
    for dx,dy in ((12,-14),(18,-11),(17,-17),(6,-13)):
        b.poly(SEA, (x-5,y-3),(x+dx,y+dy),(x+3,y+4))
        b.line(ICE, (x+dx,y+dy), (x,y))
    b.ellipse(TIDE,x-6,y-6,x+6,y+6)
    b.ellipse(ICE,x-5,y-5,x+5,y+5)
    b.ellipse(GOLD,x-4,y-4,x+4,y+4)
    b.line(WHITE,(x,y-6),(x,y+6),width=2)
    b.line(WHITE,(x-6,y),(x+6,y),width=2)
    b.dot(GLASS,(x-2,y-2),(x+2,y+2))


def anvil(b,x,y):
    b.poly(INK,(x-11,y-4),(x+10,y-4),(x+8,y),(x+5,y+2),(x+9,y+7),
           (x-5,y+7),(x-2,y+1),(x-8,y))
    b.poly(SLATE,(x-10,y-3),(x+9,y-3),(x+5,y),(x+2,y+2),(x+6,y+5),
           (x-3,y+5),(x,y),(x-7,y-1))
    b.line(STEEL,(x-9,y-2),(x+8,y-2))
    b.line(LIGHT,(x-10,y-4),(x+9,y-4))
    b.line(FLAME,(x-4,y-5),(x+6,y-5))
    b.line(BRASS,(x-3,y+5),(x+6,y+5))
    b.dot(WHITE,(x,y-4),(x+2,y-5))


def hood(b,x,y):
    b.poly(INK,(x-10,y+8),(x-8,y-4),(x-1,y-11),(x+6,y-8),(x+10,y+7),(x+5,y+10))
    b.poly(TIDE,(x-9,y+7),(x-7,y-3),(x-1,y-10),(x+5,y-7),(x+9,y+7),(x+5,y+9))
    b.poly(WASH,(x-1,y-9),(x+4,y-6),(x+6,y+1),(x+2,y-4))
    b.poly(INK,(x-6,y+5),(x-5,y-2),(x,y-5),(x+5,y-3),(x+6,y+6),(x,y+9))
    b.line(GOLD,(x-7,y+4),(x-4,y-3),(x,y-6),(x+5,y-4),(x+7,y+4))
    b.line(ICE,(x-7,y-3),(x-3,y-8),(x+1,y-9))
    b.line(WHITE,(x-4,y),(x-2,y+1))
    b.line(WHITE,(x+1,y+1),(x+3,y))
    b.line(RUST,(x-6,y+4),(x,y+6),(x+5,y+4),width=2)
    b.line(BRASS,(x-5,y+6),(x,y+8),(x+4,y+6))


def door(b,x,y):
    for r,col in ((10,INK),(9,STEEL),(8,SLATE),(6,INK),(5,TIDE),(3,WASH)):
        b.ellipse(col,x-r,y-r,x+r,y+r)
        b.rect(col,x-r,y,x+r,y+11)
    for side in (-1,1):
        for j in (-1,3,7):
            b.line(INK,(x+side*7,y+j),(x+side*10,y+j))
        b.line(GOLD,(x+side*5,y+1),(x+side*5,y+10))
        b.line(LEAF,(x+side*6,y-5),(x+side*9,y-7),(x+side*10,y-4))
    b.line(ICE,(x,y-4),(x,y+10))
    b.poly(WHITE,(x-2,y+3),(x,y-1),(x+2,y+3),(x,y+7))
    b.line(BRASS,(x-3,y-9),(x,y-6),(x+3,y-9))
    b.dot(WHITE,(x,y-8))


def spirit(b,x,y):
    for dx in (-1,1):
        b.line(WASH,(x+dx*3,y-2),(x+dx*7,y-6),(x+dx*8,y-10),width=2)
        b.line(ICE,(x+dx*3,y-2),(x+dx*7,y-6),(x+dx*8,y-10))
        b.line(ICE,(x+dx*6,y-5),(x+dx*5,y-9))
        b.line(ICE,(x+dx*7,y-6),(x+dx*10,y-8))
    b.poly(TIDE,(x-6,y-3),(x,y-5),(x+6,y-3),(x+5,y+4),(x,y+10),(x-5,y+4))
    b.poly(ICE,(x-9,y-2),(x-2,y),(x,y-4),(x+2,y),(x+9,y-2),(x+3,y+3),(x,y+9),(x-3,y+3))
    b.line(TIDE,(x-4,y+1),(x-2,y+2))
    b.line(TIDE,(x+4,y+1),(x+2,y+2))
    b.line(GLASS,(x,y),(x,y+5))
    b.dot(GOLD,(x,y-2))


def mallet(b,x,y):
    b.line(INK,(x-7,y+6),(x+3,y-2),width=3)
    b.line(BRASS,(x-7,y+6),(x+3,y-2))
    b.poly(INK,(x-4,y-4),(x+1,y-7),(x+9,y+1),(x+5,y+5))
    b.poly(STEEL,(x-2,y-4),(x+1,y-6),(x+7,y),(x+4,y+3))
    b.line(LIGHT,(x+1,y-6),(x+7,y))
    b.line(FLAME,(x-1,y-2),(x+2,y-5),width=2)
    b.line(SILVER,(x+4,y+3),(x+7,y))
    b.dot(WHITE,(x+6,y))


def lantern(b,x,y):
    b.line(INK,(x,y-8),(x,y-4))
    b.rect(INK,x-3,y-4,x+3,y+3)
    b.rect(FLAME,x-2,y-3,x+2,y+2)
    b.rect(LIGHT,x-1,y-3,x+1,y+1)
    b.line(WHITE,(x,y-2),(x,y))
    b.line(BRASS,(x-2,y+3),(x+2,y+3))


def raven(b,x,y):
    b.line(INK,(x-5,y-2),(x-2,y-1),(x,y+1),(x+2,y-2),(x+5,y-3))
    b.line(INK,(x-1,y),(x+1,y))


def legends():
    d = Drawing(24,24,count=8,clip="legendary",pivot=(12,12),loop=False)
    wagon(d.cel("ink",0),12,19,True)
    giant(d.cel("ink",1),12,12)
    meteor(d.cel("ink",2),6,17)
    anvil(d.cel("ink",3),12,16)
    mallet(d.cel("ink",3),11,7)
    hood(d.cel("ink",4),12,12)
    moon(d.cel("ink",5),12,12,True,10)
    raven(d.cel("ink",5),8,16)
    door(d.cel("ink",6),12,11)
    spirit(d.cel("ink",7),12,12)
    return d


def caravan(b):
    # The pony leans into the traces, with the far legs in deep shadow.
    b.line(BRASS,(63,23),(95,27),width=2)
    for x,dx in ((69,-1),(76,5),(65,-5),(74,0)):
        b.line(INK,(x,25),(x+dx,31),(x+dx-1,34),width=3)
        b.line(RUST,(x,25),(x+dx,31),(x+dx-1,33))
    b.line(ASH,(74,21),(79,24),(82,31),width=3)
    b.line(OAK,(75,21),(80,25),(82,30))
    b.poly(INK,(56,22),(55,19),(59,12),(58,9),(62,12),(65,11),(69,19),
           (75,19),(78,22),(77,27),(65,28),(61,20))
    b.poly(OAK,(56,21),(59,14),(62,13),(66,16),(68,20),(75,20),(77,24),(74,26),(65,26),(61,18))
    b.line(BRASS,(56,20),(60,14),(62,14),(65,17))
    b.line(GOLD,(62,18),(65,24),(75,25),(85,27))
    b.line(LIGHT,(65,19),(68,21),(75,21))
    b.dot(WHITE,(60,16),(67,22))
    wagon(b,95,30)
    b.line(ASH,(82,17),(91,17))
    b.line(ASH,(104,17),(109,17))
    lantern(b,83,24)
    lantern(b,108,24)
    for x in (88,99,108):
        b.line(BRASS,(x,36),(x+4,36))
        b.dot(GOLD,(x-3,35))


def sleeper(b):
    rng = random.Random(23)
    for x,y,w in ((97,22,17),(108,28,12),(83,21,17),(75,29,12),(90,30,13),(54,31,9)):
        b.ellipse(INK,x-w,y-w//2-1,x+w,y+6)
        b.ellipse(SLATE,x-w+1,y-w//2,x+w-2,y+3)
        b.poly(STEEL,(x-w+2,y),(x-w+6,y-w//2+2),(x+3,y-w//2),(x+6,y-2),(x,y))
        b.line(EDGE,(x+2,y+2),(x+5,y-3),(x+8,y+1))
        for j in range(10):
            u,v = x+rng.randrange(-w//2,w//2+1),y-w//2+rng.randrange(-2,3)
            b.ellipse(FERN,u-3,v-1,u+3,v+2)
            b.line(MOSS,(u-2,v),(u+1,v))
            b.dot(LEAF,(u,v-1))
    giant(b,62,21)
    for j in range(4):
        x = 70+4*j
        b.rect(EDGE,x,29,x+3,35)
        b.rect(SLATE,x,29,x+2,33)
        b.line(STEEL,(x,29),(x+2,29))
    for x,y in ((48,30),(74,16),(99,12)):
        b.line(FERN,(x,y),(x-2,y-3))
        b.dot(GOLD,(x-2,y-4))


def stream(b,x,outer,inner,core):
    rng = random.Random(x)
    for y in range(26,40):
        r = (y-24)//2
        u = x + rng.randint(-2,1)
        b.line(outer,(u-r-5,y),(u+r+6,y))
        b.line(inner,(u-r-2,y),(u+r+1,y))
        if y%3!=0:
            b.line(core,(u-r,y),(u+r//2,y))
        b.dot(inner,(u+7+r,y),(u-7-r,y))


def comet(b):
    rng = random.Random(222)
    for i in range(22):
        x,y = rng.randrange(42,120),rng.randrange(2,20)
        b.line(SEA if i%2 else STEEL,(x,y),(x+3,y-2))
    for x,y in ((56,14),(72,9),(98,21),(114,12)):
        b.line(ICE,(x,y),(x+9,y-7))
        b.dot(GLASS,(x,y))
    b.poly(SEA,(73,20),(96,0),(103,0),(80,24))
    meteor(b,77,18)
    stream(b,77,TIDE,WASH,ICE)


def smith(b):
    b.poly(INK,(54,34),(59,22),(69,16),(73,16),(82,20),(86,34))
    b.poly(OAK,(60,32),(60,22),(72,17),(80,21),(82,33))
    b.ellipse(INK,61,6,79,22)
    b.ellipse(BRASS,63,8,78,21)
    b.poly(OAK,(63,15),(69,18),(77,15),(77,23),(70,29),(65,23))
    b.line(RUST,(63,15),(69,18),(75,17),(76,24),(70,26))
    b.line(BRASS,(65,17),(70,19),(75,18))
    b.line(BRASS,(66,20),(69,25))
    b.line(GOLD,(76,18),(74,23))
    b.rect(INK,65,13,78,16)
    b.line(WHITE,(68,15),(70,15))
    b.line(WHITE,(75,15),(77,15))
    b.line(BRASS,(72,15),(72,17),(73,17))
    b.poly(SLATE,(61,13),(64,8),(68,6),(73,6),(78,10),(79,13))
    b.line(STEEL,(63,12),(67,8),(74,8))
    b.line(GOLD,(62,13),(79,13))
    b.line(SILVER,(72,8),(72,13))
    b.line(INK,(60,22),(66,28),(81,20),width=7)
    b.line(STEEL,(60,22),(66,28),(81,20),width=5)
    b.line(SILVER,(59,20),(65,25),(78,19))
    mallet(b,86,13)
    b.ellipse(OAK,76,15,82,21)
    b.line(BRASS,(77,16),(81,16),(81,20))
    anvil(b,91,28)
    for u,v in ((96,18),(101,21),(93,16),(105,15),(87,21),(99,16)):
        b.line(FLAME,(u,v),(u-2,v+2))
        b.dot(WHITE,(u,v))
    b.line(INK,(55,22),(64,22),width=2)
    lantern(b,57,30)


def lost(b):
    b.line(RUST,(57,10),(78,32),width=3)
    b.line(SILVER,(54,6),(61,14))
    b.line(BRASS,(62,9),(55,15))
    b.poly(INK,(48,34),(57,30),(63,21),(77,15),(88,24),(86,33))
    b.poly(TIDE,(51,33),(61,28),(65,21),(74,17),(87,24),(85,32))
    b.line(WASH,(59,30),(67,21),(75,18),(84,24),width=2)
    b.line(GOLD,(57,32),(68,26),(74,27),(81,24))
    hood(b,73,14)
    b.line(INK,(79,28),(92,21),width=5)
    b.line(RUST,(79,28),(92,21),width=3)
    b.line(GOLD,(82,25),(89,22))
    b.line(BRASS,(94,34),(94,12),(97,10),width=2)
    b.line(BRASS,(97,10),(99,12),(98,14))
    b.line(LIGHT,(95,14),(95,27))
    lantern(b,98,22)
    b.ellipse(ASH,90,17,95,21)
    b.line(BRASS,(91,17),(94,17),(95,19))
    for x in (39,44,51,57,107,112,117):
        b.line(FERN,(x,38),(x-2,30))
        b.dot(GOLD,(x-2,30))


def crimson(b):
    stream(b,82,ASH,COAL,FLAME)
    for x,y in ((61,18),(53,15),(103,14),(111,18),(84,22),(73,13)):
        raven(b,x,y)
    for x,y in ((61,21),(101,16)):
        b.rect(INK,x-3,y,x+4,30)
        b.poly(INK,(x-5,y+1),(x,y-9),(x+3,y-3),(x+5,y+1))
        b.line(OAK,(x-4,y),(x,y-9))
        b.line(FLAME,(x,y+3),(x,y+5))
        b.line(RED,(x+3,y+3),(x+3,y+5))


def gateway(b):
    for x,y in ((53,23),(65,15),(98,13),(111,24)):
        b.rect(INK,x-4,y,x+4,33)
        b.rect(SLATE,x-3,y,x+2,31)
        b.line(STEEL,(x-2,y),(x-2,30))
        b.line(INK,(x-4,24),(x+3,25))
        b.rect(FERN,x-5,y-1,x+5,y+1)
        b.line(LEAF,(x-4,y-1),(x+3,y-1))
        b.line(MOSS,(x-4,y),(x-4,y+4))
        b.line(LIGHT,(x-1,y+4),(x+1,y+6),(x-1,y+8))
    door(b,82,21)
    for j in range(3):
        y = 33+2*j
        b.line(TIDE,(72-3*j,y),(92+3*j,y))
        b.line(WASH,(78-2*j,y),(87+2*j,y))
        b.line(ICE,(79+j,y),(82+j,y))
    b.line(INK,(65,20),(68,20))
    b.line(INK,(96,20),(98,20))
    lantern(b,68,28)
    lantern(b,96,28)


def migration(b):
    for x,y in ((48,19),(61,13),(104,18),(119,14)):
        b.line(TIDE,(x,y),(x+12,y-3),(x+19,y-9),width=3)
        b.line(ICE,(x,y),(x+12,y-3),(x+19,y-9))
        b.ellipse(WASH,x-4,y-3,x+3,y+3)
        b.ellipse(ICE,x-3,y-2,x+2,y+1)
        b.dot(GLASS,(x,y))
    for x in (83,92):
        b.line(WASH,(x,21),(x-5,28),(x-5,35),width=3)
        b.line(ICE,(x,21),(x-5,28),(x-5,35))
        b.line(ICE,(x,21),(x+4,29),(x+7,34))
    b.ellipse(TIDE,76,14,96,25)
    b.ellipse(WASH,76,15,95,23)
    b.line(ICE,(74,17),(79,15),(92,15),(96,19),(100,15))
    b.line(GLASS,(83,16),(90,16))
    spirit(b,74,14)
    for x,y in ((87,18),(90,20),(94,18),(95,21)):
        b.dot(ICE,(x,y))
    for x in (67,75,79,91,102):
        b.line(WASH,(x,36),(x+6,36))
        b.dot(ICE,(x+3,35))


def encounters():
    d = Drawing(160,40,count=8,clip="encounters",pivot=(80,33),loop=False)
    d.add_layer("story")
    d.add_layer("edges")
    for i, scene in enumerate((caravan, sleeper, comet, smith, lost, crimson, gateway, migration)):
        field(d,i)
        scene(d.cel("story",i))
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
const cues = [
  [[83,23,2],[103,14,2]], [[51,21,1],[72,10,1]], [[77,18,8],[56,14,2],[98,21,2]],
  [[92,23,4],[97,17,2]], [[98,21,3],[59,11,2]], [[101,20,2],[62,24,1]],
  [[82,24,4],[69,26,2],[95,26,2]], [[74,12,2],[49,19,2],[105,17,3]]
];
for(const [i,points] of cues.entries()) {
  const f=createFrame(160,40), p=painterFor(f);
  for (const [x,y,r] of points) {
    sparkle(p,x,y,r,hex("#fffff4"),hex(i===2||i===7 ? "#85efef" : "#ffda6f"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    d.add_layer("light")
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    size = d.width*d.height*4
    for i in range(d.count):
        d.cel("light", i).image.frombytes(rgba[i*size:(i+1)*size])
    return d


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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="legendary-"))
    out.mkdir(exist_ok=True, parents=True)
    total = 0
    for doc in (legends(), encounters()):
        name = doc.clip
        cols = 8 if name == "legendary" else 1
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
        zoom = 5 if name == "legendary" else 3
        image.resize((image.width*zoom, image.height*zoom), Image.Resampling.NEAREST).save(out / file)
        total += publish(image, PUBLIC / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
