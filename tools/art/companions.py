"""Twelve small Wyrdholt companions with individual eight-cel actions.

python -B tools/art/companions.py [--ship | --check] [--proof PATH]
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

PUBLIC = ROOT / "apps/mobile/public/art"
INK, EDGE, SLATE = "#111926", "#222740", "#404461"
ASH, OAK, RUST, BRASS = "#392434", "#68333a", "#995040", "#cb7c48"
GOLD, LIGHT, WHITE = "#f4ad52", "#ffcf70", "#fff4b6"
SEA = "#4d97c4"
POOL, TIDE, WASH, ICE, GLASS = "#1d3145", "#22536a", "#33899b", "#79d7d1", "#d9ffff"
COAL, SUN = "#871f32", "#ffec82"
FERN = "#3a5549"
WINE = "#702039"
GREEN, MINT = "#338462", "#efffa9"
BLUE, PINK = "#544688", "#fcceff"
BLOOD, BLUSH = "#ac294a", "#ff8c79"
STEEL, SILVER = "#7189ac", "#c5e1f1"
GRAY, SNOW, SKY = "#6883b3", "#f7f3e8", "#86d9f3"
LIME, MOSS, LEAF = "#c4de67", "#72863b", "#9db251"
RED, FIRE, MAGMA, LAVA = "#bc3032","#ffe37f","#ff7839","#e44621"
ORCHID, IRIS, LILAC, MAUVE = "#faa8fe","#c37be6","#a89fea","#7566aa"
COMPANIONS = ("moonfox", "emberWolf", "tinyTreant", "frostOwl", "crystalBeetle",
          "shadowLynx", "goldenHare", "ancientDragonling", "mushroomSprite",
          "stormRaven", "lanternDeer", "starbornWisp")
PACE = (150,160,185,160,120,165,155,130,165,145,185,145)


def spark(b,x,y,c=LIGHT,radius=1):
    b.line(c,(x-radius,y),(x+radius,y))
    b.line(c,(x,y-radius),(x,y+radius))
    b.dot(GLASS,(x,y))


def jewel(b,x,y,w,h,body,gem,rim):
    b.poly(body,(x-w,y),(x,y-h),(x+w,y),(x,y+h))
    b.poly(gem,(x-w+1,y),(x,y-h+1),(x,y+h-1))
    b.line(rim,(x-w+1,y),(x,y-h+1),(x+w-1,y))
    b.line(rim,(x,y),(x,y+h-1))
    b.dot(GLASS,(x,y-h+1))


def eye(b,x,y,c,blink):
    if blink:
        b.line(INK,(x-1,y),(x+1,y))
    else:
        b.rect(INK,x-1,y-1,x+1,y+1)
        b.line(c,(x,y),(x+1,y))
        b.dot(GLASS,(x,y-1))


def paw(b,x,y,a,c):
    b.poly(INK,(x-1,y-8),(x+3,y-6),(x+1,y-2),(x+3,y),(x-2,y))
    b.line(a,(x+1,y-6),(x,y-1),(x+1,y-1),width=2)
    b.line(c,(x-1,y-1),(x+2,y-1))


def cub(b,f,i):
    # Fox's sweeping tail, wolf's howl and lynx's independent ear tufts.
    fox,wolf,lynx=i==0,i==1,i==5
    rim,body,face,fur,glow=(
        (SLATE,GRAY,SILVER,SNOW,SKY) if fox else
        (WINE,RUST,BRASS,MAGMA,FIRE) if wolf else
        (EDGE,BLUE,MAUVE,LILAC,ORCHID)
    )
    lift=(0,0,1,1,1,0,0,0)[f]
    sweep=(1,2,3,5,4,3,1,0)[f]
    # The curled tip follows the hips one key after the breath.
    if fox:
        y=7+sweep
        b.poly(INK,(11,23),(6,25),(1,19),(1,y+2),(5,y-3),(5,y+2),(9,y+6),(8,17),(14,20))
        b.poly(body,(11,23),(6,23),(2,18),(2,y+2),(4,y-2),(5,y+2),(8,y+6),(7,18),(13,20))
        b.poly(face,(2,y+2),(4,y-2),(5,y+2),(8,y+6),(4,y+5),(4,y+8))
        b.line(fur,(2,y+5),(2,y+2),(4,y-2))
        b.line(SKY,(4,18),(7,21),(11,21))
    elif wolf:
        y=16-sweep//2
        b.poly(INK,(13,21),(8,18),(2,y-5),(2,y+1),(6,y+6),(4,y+7),(9,24),(12,23))
        b.poly(body,(11,21),(7,18),(3,y-3),(3,y+1),(7,y+6),(10,22))
        b.line(MAGMA,(10,20),(5,y),(3,y-3),width=2)
        b.line(FIRE,(5,y),(3,y-3))
    else:
        y=18-sweep//2
        b.line(INK,(11,22),(6,22),(4,y),(5,y-4),width=5)
        b.line(face,(11,22),(6,22),(4,y),(5,y-4),width=3)
        b.rect(INK,4,y-6,7,y-3)
        b.line(glow,(5,y-5),(5,y-3))
    for x in (11,21):
        paw(b,x,27,rim,body)
    b.ellipse(INK,6,14-lift,24,25)
    b.ellipse(body,7,15-lift,23,24)
    b.line(face,(8,18-lift),(11,16-lift),(19,15-lift),width=2)
    b.line(rim,(10,22),(12,24),(19,24))
    for x in (8,18):
        paw(b,x,28,body,fur)
    b.ellipse(face,16,15-lift,23,23)
    b.poly(fur,(15,17-lift),(24,17-lift),(22,24),(19,21),(17,22))
    # Muzzle and shoulders rise independently during the howl.
    howl=(0,1,2,4,4,3,1,0)[f] if wolf else 0
    y=12-lift-howl
    lag=(0,0,1,1,0,0,0,1)[f]
    for x,k,t in ((16,-1,lag),(24,1,0)):
        e=y-7+t
        if wolf: e=max(1,e-2)
        elif fox: e-=2
        b.poly(INK,(x-3,y-1),(x+k*3,e),(x+3,y-1),(x+1,y+2))
        b.poly(face,(x-2,y),(x+k*2,e+2),(x+2,y))
        b.line(rim,(x+k,e+4),(x,y))
        if lynx:
            b.line(glow,(x+k*3,e+1),(x+k*4,e-1))
            b.line(LILAC,(x+k*3,e+2),(x+k,e+4))
            b.line(INK,(x+k*4,e-2),(x+k*3,e))
    b.poly(INK,(13,y-1),(18,y-5),(24,y-5),(27,y-2),(27,y+2),(30,y+4),
           (25,y+7),(19,y+8),(13,y+5),(10,y+5),(13,y+2))
    b.poly(face,(14,y),(18,y-4),(24,y-4),(26,y-1),(26,y+3),(29,y+4),
           (24,y+6),(18,y+6),(12,y+4),(15,y+2))
    b.poly(fur,(13,y+4),(19,y+2),(20,y+4),(26,y+2),(29,y+4),(24,y+6),(19,y+6))
    b.line(body,(14,y+1),(17,y-2),(20,y-3))
    b.line(rim,(15,y+4),(17,y+2))
    eye(b,21,y+1,glow,(f==6 if not wolf else howl>2))
    b.rect(INK,27,y+3-howl//2,29,y+4-howl//2)
    if wolf:
        b.line(LIGHT,(18,y-2),(20,y-3),(23,y-3))
        b.poly(FIRE,(13,y+1),(11,y+4),(16,y+2),(15,y+6),(19,y+5))
    if wolf:
        if howl>=2:
            b.line(INK,(24,y+4),(27,y+4),(27,y+5))
            b.line(RED,(25,y+5),(26,y+5))
        for x,t in ((9,0),(13,3),(16,6)):
            u=(t+f)%8
            b.poly(RED,(x-2,18),(x,11-u//2),(x+3,17))
            b.line(MAGMA,(x+1,17),(x,13-u//2))
            b.dot(FIRE,(x,15),(x-1,10-u//2))
    elif fox:
        b.line(GRAY,(18,y+3),(21,y+4),(22,y+3))
        b.line(SNOW,(20,y-4),(23,y-3),(22,y-1))
        b.line(TIDE,(16,y+7),(22,y+8))
        jewel(b,21,y+9,2,3,TIDE,ICE,GLASS)
        if f in (1,2,3):
            spark(b,8,7-f,SKY,2 if f==2 else 1)
    else:
        for x,v in ((10,19),(13,21),(15,19),(17,13),(19,10)):
            b.dot(rim,(x,v-lift),(x+1,v-lift))
        b.line(ORCHID,(16,y+3),(18,y+4))
        b.line(LILAC,(18,y-3),(22,y-4))
        b.line(MAUVE,(26,y+1),(27,y+2),(27,y+4))
        b.line(LILAC,(18,y+4),(14,y+8),(13,y+4),width=2)
        b.dot(ORCHID,(14,y+7))
        if f in (1,3,5): spark(b,6+f,15-f,ORCHID)
        b.dot(ORCHID,(17,y+6))


def treant(b,f):
    sway=(0,1,1,0,0,-1,-1,0)[f]
    y=12+(0,0,-1,-2,-1,-1,0,0)[f]
    for k in (-1,1):
        x=15+k*5
        b.line(INK,(x,19),(x,25),(x+3*k,27),width=6)
        b.line(OAK,(x,19),(x,25),(x+3*k,27),width=4)
        b.line(BRASS,(x,22),(x,25),(x+3*k,27))
        b.line(BRASS,(x-2*k,24),(x-k,27))
        t=(1,3,6,5,2,1,0,0)[f] if k>0 else 0
        b.line(INK,(x,18),(x+k*6,20-t),(x+k*8,18-t),width=5)
        b.line(BRASS,(x,18),(x+k*6,20-t),(x+k*8,18-t),width=2)
        b.line(GOLD,(x+k*5,19-t),(x+k*5,16-t))
    b.poly(INK,(7,y-3),(21,y-6),(25,y-1),(22,y+11),(14,25),(7,22))
    b.poly(RUST,(8,y-3),(21,y-5),(24,y-1),(21,y+10),(15,24),(8,21))
    b.line(OAK,(10,y+2),(10,y+7),(13,y+10),width=2)
    b.line(BRASS,(11,y+3),(12,y+9))
    b.line(GOLD,(18,y+6),(18,y+8))
    for u in (14,21):
        eye(b,u,y+2,LIME,f==5)
    b.line(INK,(16,y+6),(19,y+6),(20,y+5))
    b.line(LEAF,(12,y+7),(16,y+8),(21,y+6))
    b.line(OAK,(7,12),(4,7),(4,5),width=3)
    b.line(GOLD,(6,10),(4,7),(6,6))
    for x,v,r in ((10,7,4),(22,7,3),(15,6,4)):
        x+=sway
        v+=y-12
        b.ellipse(FERN,x-r,v-r+1,x+r,v+r+1)
        b.ellipse(MOSS,x-r+1,v-r+1,x+r,v+r-1)
        b.line(LEAF,(x-r+1,v),(x-1,v-r+1),(x+2,v-r+1),width=2)
        b.dot(MINT,(x-2,v-1),(x+2,v+2))
    b.line(LIME,(14,y-5),(17+sway,2),(20+sway,2))
    b.dot(BLUSH,(19+sway,4),(21+sway,5))


def bird(b,f,i):
    owl=i==3
    c,m,l=(GRAY,SILVER,SNOW) if owl else (EDGE,SLATE,MAUVE)
    y=(11,9,8,7,8,10,12,12)[f]
    x=16
    if not owl:
        b.poly(INK,(11,y+6),(2,y+14),(8,y+12),(6,y+15),(17,y+10))
        b.line(m,(5,y+13),(13,y+7),width=2)
        b.line(l,(6,y+12),(10,y+10))
    for k in (1,-1):
        v=(-2,-5,-7,-4,0,6,7,6)[f]
        a=(11,12,12,12,12,12,11,11)[f]
        s=14+k*4
        b.poly(INK,(s,y+4),(14+k*a,y+v),(14+k*(a-1),y+v+5),(s,y+11))
        for j in range(3):
            u=14+k*(a-j*2)
            z=y+v+j*3
            b.poly(c,(s,y+4),(u,z+1),(u-k,z+4),(s,y+10))
            b.line(m,(s,y+4+j),(u,z+1),width=2)
            b.line(l,(s+k*2,y+4+j),(u,z+1))
    b.ellipse(INK,9,y+1,22,y+15)
    b.ellipse(c,10,y+1,21,y+14)
    b.ellipse(m,12,y+6,21,y+13)
    for u in (14,18):
        b.line(GOLD,(u,y+14),(u+2,y+14))
        b.line(c,(u,y+9),(u+1,y+10),(u+2,y+9))
    if owl:
        b.ellipse(INK,9,y-5,24,y+7)
        b.ellipse(m,10,y-4,23,y+6)
        for u,k in ((14,-1),(20,1)):
            b.poly(m,(u-k,y-2),(u+5*k,y-6),(u+3*k,y+1))
            b.ellipse(l,u-2,y-2,u+2,y+4)
            eye(b,u,y+1,SKY,f==6)
            b.line(c,(u,y-2),(u+3*k,y-3))
        b.poly(BRASS,(16,y+2),(19,y+2),(17,y+5))
        b.dot(LIGHT,(17,y+3))
        if f<5:
            spark(b,5,y+12+f,SKY,2 if f==2 else 1)
    else:
        b.poly(INK,(12,y+1),(11,y-3),(15,y-2),(21,y-6),(24,y-3),(25,y+2),(20,y+9),(12,y+6))
        b.poly(m,(13,y+1),(19,y-4),(23,y-3),(24,y+2),(20,y+5),(16,y+5))
        b.line(l,(16,y-1),(19,y-3),(22,y-3))
        b.poly(INK,(23,y),(30,y+2),(30,y+5),(28,y+4),(22,y+3))
        b.line(STEEL,(24,y+1),(28,y+2),(29,y+4))
        eye(b,21,y,SKY,f==4)
        b.line(SKY,(18,y+4),(15,y+8),(18,y+7),(16,y+11))
        b.line(STEEL,(13,y+1),(15,y+4),(17,y+5))
        if f in (1,2,3): spark(b,8,y-2,SKY,2 if f==2 else 1)

def beetle(b,f):
    y=(20,19,18,16,16,16,18,20)[f]
    arc=(0,2,4,6,5,4,3,1)[f]
    for k in (-1,1):
        for j in range(3):
            x=15+k*(5+j*2)
            v=y+4-j*2
            t=3 if f in (2,3) else 5
            b.line(INK,(15+k*3,v-2),(x,v),(x+k*2,v+t),width=2)
            b.line(GOLD,(x,v),(x+k*2,v+t-1))
        if arc>3:
            u=15+k*14
            b.poly(STEEL,(15,y+2),(u,y-arc),(u,y-3),(15+k*4,y+3))
            b.line(SKY,(u,y-arc),(15,y+2))
            b.line(SNOW,(u,y-3),(15,y+2))
    b.ellipse(INK,7,y-5,24,y+6)
    b.ellipse(TIDE,10,y-4,21,y+5)
    b.ellipse(EDGE,13,y-5,18,y+6)
    b.line(GOLD,(14,y+3),(17,y+3))
    b.line(ICE,(14,y+1),(17,y+1))
    b.dot(WHITE,(15,y+4))
    for k in (-1,1):
        base=15+k
        x=15+k*(7+arc//2)
        b.poly(INK,(base,y-5),(x-k*2,y-9-arc),(x+k,y-5-arc),(x+k,y), (base+k,y+6))
        b.poly(WASH,(base,y-4),(x-k*2,y-8-arc),(x,y-5-arc),(x,y),(base+k,y+5))
        b.poly(MAUVE,(x-k*3,y-7-arc),(x,y-5-arc),(base+k*2,y+2))
        b.line(SKY,(x-k*3,y-7-arc),(x,y-5-arc),(base+k*2,y+2))
        b.line(ICE,(base+k,y+5),(x,y-1))
        b.line(SNOW,(base+k,y+4),(x,y-2))
        b.dot(SNOW,(x-k*2,y-5-arc))
        b.line(BRASS,(15+k,y-3),(15+k*3,y-9),(15+k*6,y-11))
        b.dot(WHITE,(15+k*6,y-11))
    b.ellipse(INK,11,y-7,19,y-2)
    b.line(GOLD,(13,y-6),(17,y-6))
    b.dot(LIGHT,(13,y-4),(17,y-4))
    jewel(b,15,y-1,2,3,BLUE,ORCHID,PINK)
    if f<4: spark(b,10,9-f,SKY)


def hare(b,f):
    y=16+(0,1,1,-1,-5,-3,1,0)[f]
    shift=(0,0,-1,-1,0,1,1,0)[f]
    tilt=(0,1,2,4,5,4,1,1)[f]
    b.ellipse(INK,3,y,10,y+6)
    b.ellipse(WHITE,4,y+1,9,y+5)
    b.ellipse(INK,7,y-3,24,y+11)
    b.ellipse(BRASS,8,y-2,23,y+10)
    b.ellipse(GOLD,8,y-1,19,y+8)
    b.line(LIGHT,(9,y+3),(10,y),(14,y-1))
    b.ellipse(WHITE,15,y+2,22,y+9)
    b.line(OAK,(10,y+9),(15,y+9),(17,y+11),width=3)
    b.line(LIGHT,(10,y+9),(15,y+10),(17,y+10),width=2)
    b.line(GOLD,(21,y+5),(22+shift,y+10),(24+shift,y+10),width=3)
    b.dot(WHITE,(23+shift,y+10))
    for x,k in ((17,-1),(21,1)):
        u=x-3-tilt+k
        v=y-13+tilt
        b.poly(INK,(x-2,y-2),(u-3,v+1),(u-1,v-1),(u+2,v),(x+2,y-4))
        b.poly(GOLD,(x-1,y-2),(u-2,v+1),(u,v),(x+1,y-4))
        b.line(BLUSH,(u,v+2),(x,y-4))
        b.line(WHITE,(u-2,v+2),(u,v+5))
    b.ellipse(INK,14,y-7,27,y+4)
    b.ellipse(LIGHT,15,y-6,26,y+3)
    b.poly(GOLD,(15,y-3),(20,y-6),(17,y+1),(21,y+3),(16,y+1))
    b.line(WHITE,(18,y+2),(22,y+1),(26,y+1))
    eye(b,22,y-2,WINE,f==2)
    b.dot(BLOOD,(26,y),(27,y))
    b.line(BRASS,(24,y+1),(25,y+2))
    b.line(TIDE,(16,y+4),(21,y+5),width=2)
    b.dot(SKY,(20,y+4))
    if f in (3,4,5): spark(b,6,12-f,WHITE,2 if f==4 else 1)


def dragon(b,f):
    v=(1,3,6,8,7,4,2,0)[f]
    y=16-v//2
    b.line(INK,(16,y+6),(9,y+8),(4,y+6),(3,y-v//2),width=5)
    b.line(GREEN,(16,y+6),(9,y+8),(4,y+6),(3,y-v//2),width=3)
    b.line(LIME,(10,y+7),(6,y+6),(4,y+3))
    b.poly(GOLD,(1,y),(2,y-5),(6,y),(3,y-1))
    for x in (10,18):
        paw(b,x,y+11,GREEN,LIGHT)
    b.ellipse(INK,7,y-5,22,y+9)
    b.ellipse(GREEN,8,y-4,21,y+8)
    b.ellipse(LIME,15,y-4,21,y+7)
    for u in (3,5):
        b.line(GOLD,(16,y+u),(20,y+u-1))
    # Fan out the golden membrane between the three raised fingers.
    wrist=7+v//2
    wingY=y-v-2
    b.poly(INK,(14,y+3),(wrist,wingY),(1,wingY-1),(4,y),(5,y+5),(9,y+4))
    b.poly(BRASS,(13,y+2),(wrist,wingY+1),(2,wingY),(5,y),(6,y+4),(10,y+3))
    b.line(LIGHT,(2,wingY),(wrist,wingY+1),(13,y+3))
    b.line(GOLD,(6,y+4),(wrist,wingY+1),(5,y))
    b.line(WHITE,(2,wingY),(wrist-1,wingY))
    b.poly(INK,(14,y-2),(14,y-11),(18,y-7),(22,y-8),(25,y-11),(25,y-5),(29,y-2),(27,y+3),(21,y+4))
    b.poly(LEAF,(15,y-2),(15,y-9),(18,y-6),(23,y-7),(24,y-6),(28,y-1),(26,y+2),(21,y+3))
    b.line(GOLD,(18,y-6),(15,y-10),width=2)
    b.line(LIGHT,(23,y-7),(25,y-10))
    b.line(GREEN,(15,y-1),(18,y),(16,y+4),(20,y+3))
    eye(b,22,y-3,MAGMA,f==5)
    b.line(WHITE,(22,y+1),(26,y+1))
    b.line(MOSS,(16,y-3),(17,y-5),(19,y-5))
    b.line(WHITE,(16,y-4),(18,y-5))
    b.dot(INK,(26,y-1))
    if f in (5,6,7):
        b.line(MAGMA,(27,y+1),(28,15-f))
        spark(b,28,15-f,FIRE,2 if f==6 else 1)

def mushroom(b,f):
    sway=(0,1,2,1,0,-1,-2,-1)[f]
    x,y=15+sway,15+abs(sway)
    for k in (-1,1):
        a=15+k*4
        b.line(INK,(a,21),(a,26),(a+2*k,27),width=4)
        b.line(BRASS,(a,22),(a,26),(a+2*k,27),width=2)
        b.line(INK,(a,21),(x+k*9,20-k*sway),width=4)
        b.line(GOLD,(a,21),(x+k*9,20-k*sway),width=2)
    b.ellipse(INK,x-7,y-4,x+7,y+9)
    b.ellipse(GOLD,x-6,y-3,x+6,y+8)
    b.ellipse(WHITE,x-4,y,x+6,y+7)
    for u in (-2,4): eye(b,x+u,y+3,FERN,f==1)
    b.dot(RED,(x,y+5),(x+1,y+5))
    # Grow a luminous patch on the cap and release one spore per side.
    b.poly(INK,(x-12,y),(x-10,y-7),(x-5,y-12),(x+3,y-13),(x+10,y-8),(x+12,y),(x+7,y+2),(x-6,y+2))
    b.poly(COAL,(x-11,y),(x-9,y-7),(x-5,y-11),(x+3,y-12),(x+9,y-8),(x+11,y),(x+6,y+1),(x-6,y+1))
    b.poly(LAVA,(x-10,y-2),(x-8,y-7),(x-3,y-11),(x+3,y-11),(x+8,y-8),(x+9,y-3),(x+3,y-4),(x,y-2))
    b.line(BLUSH,(x-9,y-4),(x-7,y-8),(x-2,y-10))
    b.line(LIGHT,(x-10,y),(x-1,y-2),(x+10,y))
    b.line(BLUSH,(x-7,y),(x-2,y+1),(x+7,y))
    for j,(u,v,r) in enumerate(((-4,-7,2),(-8,-3,1),(4,-8,2),(7,-4,1),(1,-5,1))):
        b.ellipse(WHITE if (j-f)%8<4 else LIGHT,x+u-r,y+v-r,x+u+r,y+v+r)
    for k,j in ((-1,0),(1,4)):
        n=(j+f)%8
        if n<6:
            spark(b,15+k*12,12-2*n,FIRE,2 if n==3 else 1)


def deer(b,f):
    nod=(0,0,1,3,4,2,1,0)[f]
    body=17+nod//2
    for x in (11,18,8,15):
        b.line(INK,(x,body+3),(x,27),(x+2,28),width=3)
        b.line(OAK if x in (11,18) else BRASS,(x,body+3),(x,26))
        b.dot(GOLD,(x,27))
    b.ellipse(INK,4,body-2,20,body+7)
    b.ellipse(RUST,5,body-1,19,body+6)
    b.ellipse(BRASS,6,body,15,body+5)
    b.line(GOLD,(6,body+2),(7,body),(13,body))
    b.dot(SNOW,(8,body+2),(11,body+3),(12,body+1))
    b.poly(SNOW,(7,body+3),(2,body-3),(5,body-3),(8,body))
    y=11+nod
    b.poly(INK,(11,body),(15,y-1),(21,y+2),(20,body+5))
    b.poly(RUST,(12,body),(16,y),(20,y+2),(19,body+4))
    b.line(WHITE,(18,y+4),(19,body+4),width=2)
    b.line(LIGHT,(13,body),(16,y+1),(16,y+5))
    for u,k in ((17,-1),(21,1)):
        b.line(BRASS,(u,y-3),(u+3*k,y-5),(u+3*k,y-9),width=2)
        b.line(LIGHT,(u+3*k,y-7),(u+5*k,y-9))
        b.line(LIGHT,(u+4*k,y-5),(u+7*k,y-6),(u+8*k,y-9))
        b.dot(WHITE,(u+5*k,y-9),(u+8*k,y-9))
    b.poly(RUST,(13,y),(8,y-3),(13,y-4),(17,y))
    b.line(BLUSH,(10,y-2),(14,y-1))
    b.ellipse(INK,14,y-4,24,y+5)
    b.ellipse(GOLD,15,y-3,23,y+4)
    b.poly(BRASS,(15,y),(21,y-3),(20,y+3),(24,y+2),(21,y+4),(16,y+3))
    eye(b,20,y-1,FERN,f==4)
    b.line(WHITE,(20,y+3),(24,y+3))
    b.dot(INK,(24,y+2),(25,y+2))
    # Fine brass chain. The lantern swings behind the head's movement.
    u=25+(0,1,1,0,-1,-2,-2,-1)[f]
    b.line(BRASS,(24,y+3),(u,y+6))
    b.rect(INK,u-3,y+6,u+3,y+12)
    b.rect(BRASS,u-2,y+7,u+2,y+11)
    b.rect(GOLD,u-1,y+7,u+1,y+11)
    b.line(WHITE,(u,y+8),(u,y+10))
    b.line(LIGHT,(u-2,y+6),(u+2,y+6))
    if f<4: spark(b,u+3,y+8,FIRE)


def wisp(b,f):
    y=(15,13,12,11,12,14,16,16)[f]
    x=(15,16,17,17,16,15,14,14)[f]
    stars=((10,0),(7,-4),(0,-6),(-7,-4),(-10,0),(-7,4),(0,6),(7,4))
    def orbit(front):
        u,v=stars[f]
        k=1 if (v>0)==front else -1
        spark(b,x+k*u,y+k*v,SKY if k==1 else ORCHID,2)
    orbit(False)
    for j,c in enumerate((MAUVE,BLUE,SEA)):
        u,v=stars[(f+j+1)%8]
        b.poly(c,(x-6+j,y),(x+6-j,y),(x+u//2,y+11-j*2),(x-3+j,y+9),(x-u//2,y+13-j))
    b.ellipse(BLUE,x-7,y-7,x+7,y+7)
    b.ellipse(MAUVE,x-6,y-6,x+6,y+6)
    b.ellipse(SKY,x-5,y-5,x+5,y+5)
    b.ellipse(GLASS,x-4,y-4,x+4,y+4)
    b.line(ICE,(x-4,y+3),(x,y+5),(x+4,y+3))
    b.line(BLUE,(x-1,y+2),(x+1,y+2))
    for k in (-1,1): eye(b,x+3*k,y,ORCHID,f==3)
    jewel(b,x,y-6,3,4,BLUE,IRIS,PINK)
    b.line(WHITE,(x-2,y-6),(x+2,y-6))
    orbit(True)



def atlas():
    d=Drawing(32,32,count=len(COMPANIONS)*8,clip="familiars",pivot=(16,28))
    for i in range(len(COMPANIONS)):
        for f in range(8):
            b=d.cel("ink",i*8+f)
            if i in (0,1,5):
                cub(b,f,i)
            elif i==2:
                treant(b,f)
            elif i in (3,9):
                bird(b,f,i)
            elif i==4:
                beetle(b,f)
            elif i==6:
                hare(b,f)
            elif i==7:
                dragon(b,f)
            elif i==8:
                mushroom(b,f)
            elif i==10:
                deer(b,f)
            elif i==11:
                wisp(b,f)
            d.frames[i*8+f].ms=PACE[i]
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="companions-"))
    out.mkdir(exist_ok=True, parents=True)
    doc = atlas()
    name = doc.clip
    cols = 8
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
    for row,name in enumerate(COMPANIONS):
        frames=[image.crop((32*f,32*row,32*f+32,32*row+32)) for f in range(8)]
        assert len({frame.tobytes() for frame in frames})==8, name
        assert all(min(frame.getbbox())>0 and max(frame.getbbox())<32 for frame in frames), name
    board=Image.new("RGBA",image.size,(41,34,52))
    board.alpha_composite(image)
    board.resize((board.width*3,board.height*3),Image.Resampling.NEAREST).save(out / "proof-3.png")
    poses=[]
    for f in range(8):
        pose=Image.new("RGBA",(128,96),(41,34,52))
        for row in range(len(COMPANIONS)):
            cel=board.crop((32*f,32*row,32*f+32,32*row+32))
            pose.alpha_composite(cel,(row%4*32,row//4*32))
        poses.append(pose.resize((512,384),Image.Resampling.NEAREST))
    poses[0].save(out/"cast.png")
    poses[0].save(out/"cast.gif",save_all=True,append_images=poses[1:],duration=150,loop=0,disposal=2)
    total = publish(image, PUBLIC / "village" / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
