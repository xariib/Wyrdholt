"""Ancient Forge. Four sets, four class weapons, Dawncoil and Awakening.

python -B tools/art/ancient-gear.py [--ship | --check] [--proof PATH]
"""
import argparse
from pathlib import Path
import sys
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/four-paths"
INK, EDGE, SLATE, STEEL, SILVER = "#111926", "#222740", "#404461", "#687798", "#b2c7d7"
ASH, OAK, RUST, BRASS = "#392434", "#68333a", "#995040", "#cb7c48"
GOLD, LIGHT, WHITE = "#f4ad52", "#ffcf70", "#fff4b6"
SEA = "#4d97c4"
POOL, TIDE, WASH, ICE, GLASS = "#1d3145", "#22536a", "#33899b", "#79d7d1", "#d9ffff"
COAL, RED, FLAME, SUN = "#871f32", "#d63c2b", "#ff7335", "#ffec82"
LEAF, MOSS, FERN = "#aeb764", "#697a56", "#3a5549"


WINE = "#702039"
GREEN, LIME, MINT = "#338462", "#9edd59", "#efffa9"
BLUE, LILAC, PINK = "#544688", "#a487ea", "#fcceff"
BLOOD, BLUSH = "#ac294a", "#ff8c79"
STEEL, SILVER = "#7189ac", "#c5e1f1"
# Deep shade, shade, main face, lip, secondary metal and stone.
TRAVEL = ("#152435", "#234657", "#26777b", "#7cecd6", "#9f5435", "#ffcb68")
THORN = ("#1c232d", "#293f3e", "#508062", "#abdc69", "#8d5f3b", "#d0ff8c")
MOLTEN = ("#16182c", "#34304a", "#644456", "#ff9752", "#ac4e31", "#ffe473")
CRIMSON = ("#241c33", "#521c3f", "#9f2942", "#f7e6cb", "#aaa2a5", "#ff5d65")
SUNLIGHT = ("#2b1933", "#5d2935", "#ce7041", "#ffe37d", "#f4a146", "#fff4a8")
SLOTS = ("weapon", "head", "chest", "gloves", "boots", "ring")
TOPICS = [f"{family}_{slot}" for family in ("wayfarer","thornbound","molten","crimson") for slot in SLOTS]
TOPICS += ["oathbreaker","starweaver","moonpiercer","hands_of_eternity","dawncoil","awakened"]


def shine(b,x,y,c=LIGHT,radius=2):
    b.line(c,(x-radius,y),(x+radius,y))
    b.line(c,(x,y-radius),(x,y+radius))
    b.dot(GLASS,(x,y))


def mark(b,x,y,p):
    d,s,f,l,m,g=p
    if p==TRAVEL:
        b.poly(d,(x,y-6),(x+2,y-2),(x+6,y),(x+2,y+2),(x,y+6),(x-2,y+2),(x-6,y),(x-2,y-2))
        b.poly(g,(x,y-5),(x+1,y-1),(x+5,y),(x+1,y+1),(x,y+5),(x-1,y+1),(x-5,y),(x-1,y-1))
        b.line(m,(x+1,y),(x+3,y))
        b.line(m,(x,y+1),(x,y+3))
        b.line(WHITE,(x,y-3),(x,y-1))
        b.dot(GLASS,(x,y))
    elif p==THORN:
        b.line(d,(x-5,y-3),(x-3,y+1),(x,y+5),(x+3,y+1),(x+5,y-3),width=3)
        b.line(l,(x-5,y-3),(x-3,y+1),(x,y+4),(x+3,y+1),(x+5,y-3))
        b.poly(GREEN,(x-3,y),(x,y-4),(x+3,y),(x,y+3))
        b.line(g,(x-2,y),(x,y-3),(x+1,y))
        b.dot(WHITE,(x-1,y))
    elif p==MOLTEN:
        b.poly(d,(x-4,y),(x,y-5),(x+4,y),(x+3,y+3),(x,y+5),(x-3,y+3))
        b.poly(RED,(x-3,y),(x-1,y-3),(x,y-2),(x+2,y-4),(x+3,y+2),(x,y+4))
        b.poly(FLAME,(x-2,y+1),(x,y-3),(x+2,y+1),(x,y+3))
        b.line(g,(x,y-1),(x,y+2),width=2)
        b.dot(WHITE,(x,y+1))
    else:
        b.poly(d,(x,y-5),(x+4,y),(x+3,y+3),(x,y+5),(x-3,y+3),(x-4,y))
        b.poly(m,(x,y-4),(x+3,y),(x+2,y+3),(x,y+4),(x-2,y+3),(x-3,y))
        b.poly(f,(x,y-3),(x+2,y+1),(x,y+3),(x-2,y+1))
        b.line(g,(x-1,y),(x-1,y+1))
        b.dot(WHITE,(x,y-1))


def scabbard(b,p):
    d,s,f,l,m,g=p
    # The full set's weapon emblem sits in the guard, separate from the gem.
    b.line(INK,(3,24),(12,15),width=6)
    b.line(m,(3,24),(12,15),width=3)
    b.line(g,(3,23),(11,15))
    b.line(d,(5,20),(7,22))
    b.line(d,(7,18),(9,20))
    if p==TRAVEL:
        b.poly(INK,(7,15),(16,5),(26,1),(24,10),(13,20))
        b.poly(f,(8,15),(17,6),(25,2),(22,10),(13,19))
        b.line(l,(8,15),(17,6),(25,2),width=2)
        b.line(GLASS,(9,15),(18,6))
        b.line(g,(12,16),(18,10),(21,10))
        b.line(s,(13,17),(22,8))
        b.line(m,(2,11),(8,12),(15,19),(16,25),width=3)
        b.line(g,(2,11),(8,12),(15,19),(16,25))
    if p==THORN:
        b.poly(INK,(6,16),(14,7),(15,10),(18,4),(24,5),(26,1),(26,12),(21,17),(21,14),(12,21))
        b.poly(f,(7,16),(14,9),(15,11),(19,5),(24,6),(25,4),(25,11),(22,15),(22,12),(12,20))
        b.line(l,(7,16),(14,9),(15,11),(19,5),(24,6),(25,4))
        b.line(g,(13,16),(16,15),(20,9),(23,8))
        b.line(d,(19,13),(22,10))
        b.line(m,(3,10),(4,16),(11,17),(13,23),(18,25),width=4)
        b.line(l,(3,10),(4,16),(11,17),(13,23),(18,25))
        b.line(g,(4,14),(1,12))
    if p==MOLTEN:
        b.poly(INK,(6,15),(13,5),(21,1),(26,2),(26,9),(16,20),(11,22))
        b.poly(s,(7,15),(14,6),(21,2),(25,3),(25,9),(16,19),(11,21))
        b.poly(f,(7,15),(14,6),(21,2),(24,3),(11,17))
        b.line(l,(9,13),(15,5),(23,2))
        b.line(RED,(11,16),(17,12),(16,9),(22,7),(23,3),width=3)
        b.line(g,(11,16),(17,12),(16,9),(22,7),(23,3))
        b.line(m,(14,19),(20,14),(19,11))
        b.line(m,(2,14),(9,13),(14,18),(14,24),width=4)
        b.line(l,(2,13),(9,12),(15,18),(15,24))
    if p==CRIMSON:
        b.poly(INK,(8,16),(17,4),(26,1),(23,10),(12,20))
        b.poly(m,(9,15),(18,5),(25,2),(22,10),(12,19))
        b.line(l,(9,15),(18,5),(25,2))
        b.line(f,(12,16),(23,4),width=2)
        b.line(g,(12,18),(20,10))
        b.poly(m,(2,8),(10,13),(17,19),(20,25),(13,22),(8,16),(4,16))
        b.line(l,(2,8),(10,13),(17,19),(20,25))
        b.line(f,(5,13),(10,15),(13,20))
        b.line(l,(7,14),(10,16))
    b.dot(g,(15,14),(12,17))
    b.dot(WHITE,(16,11),(5,23))
    mark(b,10,17,p)
    b.dot(WHITE,(3,24),(17,6))


def hood(b,p):
    d,s,f,l,m,g=p
    if p==TRAVEL:
        b.poly(d,(1,25),(3,12),(8,5),(15,1),(22,6),(25,17),(26,26),(14,22))
        b.poly(f,(2,24),(5,11),(9,5),(15,2),(21,6),(25,24),(17,21),(9,21))
        b.poly(s,(5,22),(9,10),(15,4),(21,9),(19,12),(18,20),(14,21))
        b.line(l,(3,18),(6,10),(9,6),(15,2),(20,6))
        b.poly(INK,(6,22),(8,13),(14,8),(20,12),(23,22),(15,25))
        b.line(m,(5,21),(7,13),(14,7),(21,12),(23,20),width=3)
        b.line(g,(6,21),(8,13),(14,8),(20,12),(22,21))
        b.line(BRASS,(9,19),(14,22),(20,19),width=3)
        b.line(WHITE,(9,19),(14,22),(20,19))
        mark(b,6,19,p)
        b.line(s,(13,5),(16,5),(20,9))
        b.dot(WHITE,(14,4),(19,7))
    if p==THORN:
        for i in (-1,1):
            x=14
            b.poly(d,(x+i*11,21),(x+i*8,13),(x+i*12,2),(x+i*6,7),(x+i*4,4),(x+i,15),(x,21))
            b.line(m,(x+i*8,22),(x+i*7,14),(x+i*11,4),(x+i*6,9),(x+i*4,6),(x,15),width=3)
            b.line(l,(x+i*7,22),(x+i*6,14),(x+i*11,4),(x+i*6,9),(x+i*4,6),(x,15))
            b.line(f,(x+i*5,12),(x+i*3,2))
            b.line(g,(x+i*6,20),(x+i*11,15))
        b.line(m,(3,15),(14,21),(25,15),width=4)
        b.line(l,(3,14),(14,20),(25,14))
        b.line(g,(5,18),(14,24),(23,18))
        mark(b,14,16,p)
    if p in (MOLTEN,CRIMSON):
        b.poly(d,(3,8),(9,3),(18,2),(24,7),(24,19),(15,26),(6,23))
        b.poly(f,(4,9),(10,4),(17,3),(23,8),(22,19),(15,25),(7,22))
        b.poly(s,(15,6),(21,8),(20,13),(15,17),(9,14),(7,7))
        b.line(l,(4,9),(10,4),(17,3),(23,8))
        b.line(m,(5,10),(13,15),(22,10),width=4)
        b.line(d,(5,13),(14,16),(22,13),width=4)
        b.line(g,(7,14),(11,15),width=2)
        b.line(g,(17,15),(21,14),width=2)
        for side in (-1,1):
            x=14
            if p==MOLTEN:
                b.poly(m,(x+side*7,14),(x+side*12,3),(x+side*11,18),(x+side*6,22))
                b.line(l,(x+side*7,14),(x+side*12,3))
                b.line(FLAME,(x+side*11,12),(x+side*9,17))
                for i in (0,3):
                    u=x+side*(1+i)
                    b.line(d,(u,18),(u,22),width=2)
                    b.line(g,(u,18),(u,20))
            else:
                b.poly(m,(x+side*5,13),(x+side*12,1),(x+side*11,14),(x+side*8,22),(x+side*5,26))
                b.line(l,(x+side*5,13),(x+side*12,1),(x+side*10,13))
                b.line(l,(x+side*7,14),(x+side*6,22))
                b.line(g,(x+side*10,10),(x+side*8,14))
        b.line(l,(7,8),(10,5))
        b.line(l,(18,5),(21,8))
        b.line(m,(11,22),(14,24),(17,22))
        b.dot(WHITE,(7,12),(21,12),(14,3))
        mark(b,14,8,p)
        b.line(l,(14,14),(14,19))
        b.dot(WHITE,(9,14),(19,14))

def coat(b,p):
    d,s,f,l,m,g=p
    b.poly(d,(1,8),(6,3),(10,2),(14,7),(18,2),(22,3),(27,8),(23,14),(20,13),(22,25),(15,26),(6,25),(8,13),(5,14))
    b.poly(s,(2,9),(7,4),(10,3),(14,8),(18,3),(24,6),(26,10),(20,12),(21,24),(7,24),(9,12))
    b.poly(f,(6,6),(9,4),(14,10),(19,4),(22,6),(19,16),(15,19),(10,17))
    for k in (-1,1):
        def a(x,y):
            return 14+k*x,y
        b.line(m,a(5,3),a(0,8),a(0,23),width=2)
        b.line(l,a(5,3),a(0,8))
        b.line(l,a(9,8),a(5,14),a(1,16))
        b.line(f,a(4,17),a(6,23))
        if p==TRAVEL:
            b.poly(m,a(5,4),a(10,4),a(13,10),a(8,13))
            b.line(g,a(6,4),a(10,5),a(12,10))
            b.line(d,a(7,7),a(11,10))
            b.line(l,a(3,18),a(5,23))
        if p==THORN:
            b.poly(f,a(6,5),a(12,1),a(11,7),a(13,5),a(12,13),a(8,10))
            b.line(l,a(6,5),a(12,1),a(10,9))
            b.line(g,a(13,5),a(9,12))
            b.line(m,a(5,7),a(3,13),a(6,19),width=2)
        if p==MOLTEN:
            b.poly(m,a(4,4),a(7,1),a(11,3),a(13,9),a(8,10))
            b.line(l,a(4,4),a(7,1),a(11,3),a(13,9))
            b.line(d,a(7,4),a(11,6),width=2)
            b.line(FLAME,a(1,16),a(6,13),a(5,10),a(8,10))
            b.dot(g,a(6,13))
        if p==CRIMSON:
            b.poly(m,a(4,4),a(8,2),a(12,6),a(13,12),a(8,10),a(8,14),a(5,12))
            b.line(l,a(5,4),a(8,2),a(12,7))
            b.line(d,a(7,5),a(10,8))
            b.line(g,a(4,8),a(3,16),a(5,23))
            b.line(l,a(2,16),a(4,21))
    b.rect(m,7,18,21,20)
    b.line(g,(7,18),(20,18))
    b.rect(d,12,17,16,21)
    b.rect(g,13,18,15,20)
    b.dot(WHITE,(13,18))
    for k in (-1,1):
        b.line(d,a(1,21),a(5,21))
        b.line(m,a(2,22),a(4,22))
        b.dot(l,a(2,22),a(6,16))
        if p in (MOLTEN, CRIMSON):
            b.line(d,a(6,4),a(8,4),a(10,6))
            b.line(g,a(6,5),a(8,6))
            b.line(s,a(8,7),a(10,9))
            b.dot(WHITE,a(8,3),a(10,5))
            b.dot(g,a(6,12),a(11,7))
        else:
            b.dot(WHITE,a(8,6),a(4,11))
    mark(b,14,11,p)


def mitt(b,p):
    d,s,f,l,m,g=p
    for i,(x,y) in enumerate(((5,6),(9,3),(13,2),(17,4))):
        b.rect(d,x-1,y,x+3,17)
        b.rect(f,x,y+1,x+2,15)
        b.line(l,(x,y+1),(x+2,y+1))
        b.line(s,(x,y+5),(x+3,y+5))
        b.line(m,(x,y+4),(x+2,y+4))
        b.dot(g,(x,y+2))
    b.poly(d,(4,12),(19,11),(22,7),(25,9),(25,13),(20,19),(19,26),(7,25))
    b.poly(s,(5,13),(19,12),(22,8),(24,10),(24,13),(19,18),(17,24),(8,24))
    b.line(l,(20,13),(22,9),(24,10))
    b.line(f,(6,13),(10,18),(17,18),(21,15),width=3)
    b.poly(m,(6,18),(20,18),(19,24),(8,25))
    b.line(l,(6,18),(20,18))
    b.line(g,(8,23),(18,23))
    if p==TRAVEL:
        b.line(GOLD,(6,21),(11,18),(16,21),(20,18))
        b.line(OAK,(6,18),(11,21),(16,18),(20,21))
    if p==THORN:
        b.poly(f,(2,8),(7,13),(9,21),(3,16),(1,11))
        b.line(l,(2,8),(7,13),(9,21),(3,16))
        b.line(g,(5,18),(1,16))
    if p==MOLTEN:
        b.line(FLAME,(5,14),(9,16),(8,20),(11,21))
        b.line(g,(9,16),(9,20))
        b.line(d,(12,20),(19,20))
        b.line(l,(14,21),(17,21))
    if p==CRIMSON:
        for i in (0,3,6):
            b.line(l,(6+i,18),(10+i,22))
        b.line(g,(17,16),(20,13))
    b.line(d,(8,24),(12,24))
    b.line(s,(9,22),(13,22))
    b.line(g,(9,19),(11,19))
    b.dot(WHITE,(10,4),(14,3),(19,11),(22,9),(16,19))
    b.line(m,(19,15),(22,12))
    mark(b,13,13,p)


def greave(b,p):
    d,s,f,l,m,g=p
    b.poly(d,(5,3),(9,1),(21,3),(18,13),(19,17),(25,20),(26,24),(22,26),(6,25),(5,19),(8,16))
    b.poly(s,(6,4),(10,2),(20,4),(17,14),(18,17),(24,21),(25,24),(6,24),(8,18))
    b.poly(f,(7,5),(18,5),(16,14),(18,19),(12,22),(8,20))
    b.line(l,(7,5),(8,14),(9,17))
    b.poly(m,(4,2),(20,2),(22,5),(18,8),(5,7))
    b.line(g,(5,2),(20,2),(22,5))
    b.line(d,(7,6),(18,6))
    b.line(m,(7,18),(16,16),width=2)
    b.line(g,(8,17),(15,15))
    b.poly(m,(15,23),(18,18),(25,21),(25,23))
    b.line(l,(16,22),(19,19),(24,21))
    b.line(l,(7,24),(24,24))
    b.line(d,(13,24),(15,24))
    if p==TRAVEL:
        b.line(g,(5,9),(2,6),(2,8),(6,13))
        b.line(l,(6,12),(3,11),(7,15))
    if p==THORN:
        b.poly(f,(7,14),(2,5),(3,14),(1,13),(4,18),(8,19))
        b.line(l,(7,14),(2,5),(3,14),(1,13),(4,18))
        b.line(g,(20,20),(24,18))
    if p==MOLTEN:
        b.line(RED,(17,11),(16,17),(18,20),(11,22),width=2)
        b.line(g,(17,11),(16,17),(18,20))
        b.line(FLAME,(6,23),(13,23))
    if p==CRIMSON:
        b.poly(m,(7,9),(4,4),(2,8),(5,16),(9,17))
        b.line(l,(3,6),(5,14),(8,17))
        b.line(g,(15,20),(20,23))
    b.line(d,(5,5),(12,5),(19,5))
    b.line(s,(7,3),(10,3),(12,4))
    b.line(l,(15,3),(18,3))
    b.dot(WHITE,(6,3),(19,3),(8,17),(21,20))
    b.line(d,(9,22),(14,22))
    b.line(l,(10,20),(11,20))
    b.line(s,(21,23),(24,23))
    mark(b,12,10,p)


def band(b,p):
    d,s,f,l,m,g=p
    x,y=14,16
    for r,col in ((10,d),(9,m),(8,g),(7,s),(6,d)):
        b.ellipse(col,x-r,y-r,x+r,y+r)
    b.line(l,(x-8,y-3),(x-8,y+3),(x-5,y+7))
    b.line(l,(x+8,y),(x+7,y+3))
    b.ellipse("#00000000",x-5,y-5,x+5,y+5)
    b.line(m,(x-4,y+5),(x-2,y+6),(x+2,y+6),(x+4,y+5))
    for k in (-1,1):
        def a(i,j):
            return x+k*i,y+j
        if p==TRAVEL:
            b.line(f,a(8,3),a(10,-1),a(4,-8),width=3)
            b.line(l,a(8,3),a(10,-1),a(4,-8))
            b.dot(WHITE,a(10,-1))
        if p==THORN:
            b.poly(f,a(4,-7),a(12,-13),a(10,-6),a(13,-7),a(8,2))
            b.line(l,a(4,-7),a(12,-13),a(10,-6),a(13,-7),a(8,2))
            b.line(g,a(4,-5),a(9,-3))
        if p==MOLTEN:
            b.poly(s,a(4,-8),a(8,-10),a(12,-4),a(11,1),a(7,2))
            b.line(l,a(4,-8),a(8,-10),a(12,-4))
            b.line(FLAME,a(7,-7),a(9,-3),a(8,-1))
            b.dot(g,a(9,-4))
        if p==CRIMSON:
            b.line(l,a(4,-7),a(10,-10),a(8,-4),width=2)
            b.line(f,a(9,-7),a(11,-4),a(7,1),width=2)
            b.dot(g,a(9,-7))
    b.ellipse(d,x-7,y-14,x+7,y-1)
    b.ellipse(m,x-6,y-13,x+6,y-2)
    b.ellipse(s,x-5,y-12,x+5,y-3)
    b.dot(WHITE,(x-8,y+1),(x+8,y+2),(x-3,y+8))
    b.line(f,(x-3,y+8),(x+1,y+8))
    mark(b,x,y-8,p)
    shine(b,x+7,y+5,g,1)
def jewel(b,x,y,w,h,body,gem,rim):
    b.poly(body,(x-w,y),(x,y-h),(x+w,y),(x,y+h))
    b.poly(gem,(x-w+1,y),(x,y-h+1),(x,y+h-1))
    b.line(rim,(x-w+1,y),(x,y-h+1),(x+w-1,y))
    b.line(rim,(x,y),(x,y+h-1))
    b.dot(GLASS,(x,y-h+1))



def greatblade(b):
    b.line(INK,(3,24),(12,15),width=6)
    b.line(RUST,(3,24),(12,15),width=4)
    b.line(GOLD,(3,23),(11,15))
    b.poly(INK,(6,15),(14,7),(15,8),(20,2),(26,1),(25,8),(20,13),(21,14),(12,22))
    b.poly(STEEL,(7,15),(14,8),(15,9),(20,3),(25,2),(24,8),(19,12),(20,14),(12,21))
    b.poly(SILVER,(7,15),(14,8),(15,9),(20,3),(25,2),(11,17))
    b.line(GLASS,(7,15),(14,8),(15,9),(20,3),(25,2))
    b.line(BLUE,(11,16),(18,9),(19,11),(22,7),width=2)
    b.line(LILAC,(11,16),(18,9),(19,11),(22,7))
    b.line(PINK,(17,14),(22,10))
    b.line(INK,(1,8),(4,16),(11,17),(12,24),(19,26),width=4)
    b.line(BRASS,(1,8),(4,16),(11,17),(12,24),(19,26),width=3)
    b.line(LIGHT,(1,8),(4,15),(11,16),(13,23),(19,26))
    jewel(b,10,17,5,5,BLUE,LILAC,PINK)
    shine(b,20,4,ICE)


def starstaff(b):
    b.line(INK,(2,25),(19,8),width=5)
    b.line(BRASS,(2,25),(19,8),width=3)
    b.line(GOLD,(2,24),(19,7))
    for x in (4,7,10):
        b.line(LILAC,(x,25-x),(x+2,27-x))
    b.poly(BLUE,(8,14),(7,6),(15,11),(11,3),(21,8),(25,17),(18,14),(21,22),(14,19))
    b.line(LILAC,(8,14),(7,6),(15,11),(11,3),(21,8),(25,17),(18,14),(21,22),(14,19))
    b.line(LIGHT,(8,9),(10,15),(15,20),(20,21))
    jewel(b,19,8,7,7,BLUE,LILAC,PINK)
    b.line(PINK,(9,8),(10,12),(14,16),(19,19))
    b.line(GOLD,(16,15),(13,13),(18,14))
    shine(b,19,8,WHITE,4)
    shine(b,4,13,GOLD)
    shine(b,14,24,ICE)
    b.dot(WHITE,(3,5),(11,4),(24,2))


def silver_bow(b):
    b.line(SILVER,(2,3),(12,15),(22,25))
    b.line(EDGE,(1,2),(11,4),(18,9),(23,16),(25,26),width=4)
    b.line(SEA,(1,2),(11,4),(18,9),(23,16),(25,26),width=3)
    b.line(ICE,(1,1),(11,3),(19,9),(24,16),(26,26))
    b.poly(SILVER,(4,2),(11,1),(17,5),(18,10),(14,6),(11,6),(8,9))
    b.poly(SILVER,(24,23),(26,16),(22,10),(17,9),(21,13),(21,16),(18,19))
    b.line(GLASS,(6,2),(11,1),(15,4))
    b.line(GLASS,(25,20),(26,16),(23,11))
    b.line(LIGHT,(3,24),(20,7),width=2)
    b.line(WHITE,(3,24),(20,7))
    b.poly(ICE,(20,2),(25,2),(25,7),(19,7))
    b.line(GLASS,(19,7),(25,1))
    b.line(WASH,(2,19),(2,25),(8,25))
    b.line(WASH,(11,2),(15,5),(17,8))
    b.line(WASH,(19,11),(23,15),(24,20))
    b.line(LILAC,(8,4),(13,5))
    b.line(LILAC,(23,17),(23,20))
    shine(b,17,10,ICE)
    shine(b,7,15,LIGHT,1)


def immortality(b):
    mitt(b,SUNLIGHT)
    for x,y in ((6,8),(10,6),(14,5),(18,7)):
        b.rect(OAK,x-2,y-2,x+2,y+2)
        b.rect(GOLD,x-1,y-1,x+1,y+1)
        b.line(WHITE,(x-1,y-1),(x+1,y-1))
        b.dot(GLASS,(x,y))
    b.line(TIDE,(6,13),(8,11),(10,11),(16,15),(18,15),(20,13),(18,11),(16,11),(10,15),(8,15),(6,13),width=3)
    b.line(ICE,(6,13),(8,11),(10,11),(16,15),(18,15),(20,13),(18,11),(16,11),(10,15),(8,15),(6,13))
    b.line(BRASS,(9,20),(13,22),(18,20),width=2)
    b.line(WHITE,(9,19),(13,21),(18,19))
    b.dot(ICE,(13,22))
    shine(b,13,13,WHITE,1)
    shine(b,23,4,LIGHT)


def dawncoil(b):
    for x,y in ((11,11),(16,16)):
        for r,c in ((10,ASH),(9,BRASS),(8,GOLD),(7,LIGHT),(6,RUST),(5,"#00000000")):
            b.ellipse(c,x-r,y-r,x+r,y+r)
        b.line(WHITE,(x-8,y-2),(x-7,y-5),(x-3,y-8))
        b.line(LIGHT,(x+8,y),(x+6,y+5),(x+4,y+6))
    b.line(BRASS,(4,17),(9,20),(14,20),(18,17),(20,12),width=4)
    b.line(GOLD,(4,17),(9,20),(14,20),(18,17),(20,12),width=2)
    b.line(WHITE,(6,18),(9,19),(14,19),(17,16))
    jewel(b,18,8,5,6,OAK,GOLD,WHITE)
    shine(b,18,8,LIGHT,4)
    shine(b,7,20,WHITE)
    b.dot(WHITE,(15,24),(20,23))


def awakening(b):
    b.poly(INK,(2,16),(9,3),(15,1),(24,7),(25,18),(17,26),(8,24))
    b.poly(TIDE,(3,16),(10,4),(15,2),(23,8),(24,18),(17,25),(8,23))
    b.poly(POOL,(6,15),(11,6),(16,4),(21,10),(22,17),(16,22),(9,21))
    b.line(SEA,(3,16),(10,4),(15,2),(23,8))
    b.line(WASH,(6,18),(14,5),(22,18),(6,18),(14,12),(22,18))
    b.line(ICE,(6,18),(14,5),(22,18),(6,18))
    b.line(LIGHT,(14,8),(14,21))
    for x,y in ((6,18),(14,5),(22,18)):
        jewel(b,x,y,4,4,OAK,GOLD,LIGHT)
        shine(b,x,y,WHITE)
    b.dot(GLASS,(4,5),(21,3),(24,9),(10,24))


def ancient():
    d=Drawing(28,28,count=len(TOPICS),clip="ancient",pivot=(14,14),loop=False)
    for row,palette in enumerate((TRAVEL,THORN,MOLTEN,CRIMSON)):
        for i,painter in enumerate((scabbard,hood,coat,mitt,greave,band)):
            painter(d.cel("ink",row*6+i),palette)
    for i,painter in enumerate((greatblade,starstaff,silver_bow,immortality,dawncoil,awakening)):
        painter(d.cel("ink",24+i))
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="ancient-gear-"))
    out.mkdir(exist_ok=True, parents=True)
    doc = ancient()
    name = doc.clip
    cols = len(TOPICS)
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
    sheet = Image.new("RGBA", (30*6, 30*5), INK)
    for i, topic in enumerate(TOPICS):
        tile = doc.flatten(i)
        x = i%6
        y = i//6
        assert tile.getbbox(), topic
        sheet.alpha_composite(tile, (30*x+1, 30*y+1))
    sheet.resize((sheet.width*5, sheet.height*5), Image.Resampling.NEAREST).save(out / file)
    sheet.save(out / "proof.png")
    total = publish(image, PUBLIC / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
