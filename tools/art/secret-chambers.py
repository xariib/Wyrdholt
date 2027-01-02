"""Four hidden chambers, entrance sigils and nine Challenge projects.

python -B tools/art/secret-chambers.py [--ship | --check] [--proof PATH]
"""
import argparse
import random
from pathlib import Path
import sys
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art"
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
HALLS = ("secret-path", "secret-stand", "secret-forge", "secret-vault")
STUDIES = ("trailReading", "altarLore", "campcraft", "thornGuard", "endurance",
           "guardianStudies", "smelting", "curseReading", "hiddenChambers")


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


def altar(b,x,y):
    b.poly(INK,(x-6,y),(x-4,y-8),(x+3,y-8),(x+6,y))
    b.poly(SLATE,(x-5,y),(x-3,y-7),(x+2,y-7),(x+5,y))
    b.line(STEEL,(x-5,y),(x-3,y-7))
    b.line(SILVER,(x-6,y-7),(x+6,y-7))
    b.line(GOLD,(x-6,y),(x+6,y))
    b.line(BRASS,(x-5,y-6),(x+5,y-6))
    b.line(LIGHT,(x,y-5),(x,y-2))
    b.dot(WHITE,(x,y-4))


def studies():
    d=Drawing(16,16,count=len(STUDIES),clip="challenge-studies",pivot=(8,8),loop=False)
    b=d.cel("ink",0)
    # Trail Reading
    b.poly(BRASS,(1,1),(6,3),(10,1),(14,3),(14,14),(10,12),(6,14),(1,12))
    b.poly(LIGHT,(2,2),(6,4),(10,2),(13,4),(13,12),(10,11),(6,13),(2,11))
    b.line(GOLD,(6,4),(6,12))
    b.line(OAK,(4,10),(5,8),(9,9),(11,6))
    b.line(GREEN,(9,3),(12,6))
    b.line(GREEN,(12,3),(9,6))
    b.dot(WHITE,(4,5),(11,10))
    b=d.cel("ink",1)
    altar(b,8,14)
    jewel(b,8,4,4,4,TIDE,ICE,GLASS)
    spark(b,2,4,LIGHT)
    b=d.cel("ink",2)
    for x,x2 in ((1,14),(14,1)):
        b.line(OAK,(x,11),(x2,14),width=3)
        b.line(BRASS,(x,10),(x2,13))
    b.poly(RED,(2,9),(3,3),(5,6),(8,0),(11,6),(13,3),(13,10),(8,14))
    b.poly(FLAME,(3,9),(4,6),(7,8),(8,3),(12,9),(9,12),(6,12))
    b.line(SUN,(6,9),(7,11),(9,9),(8,6),width=2)
    b.dot(WHITE,(8,9))
    b=d.cel("ink",3)
    b.poly(GREEN,(2,3),(7,1),(13,3),(12,10),(8,15),(3,11))
    b.poly(FERN,(3,4),(7,2),(12,4),(11,10),(8,13),(4,10))
    for k in (-1,1):
        b.line(LIME,(7,12),(7+5*k,7),(7+7*k,2))
        b.line(LEAF,(7+4*k,8),(7+4*k,4))
    jewel(b,7,6,3,4,MOSS,LIME,MINT)
    b.dot(WHITE,(7,4))
    b=d.cel("ink",4)
    for x,y in ((1,12),(5,9),(9,6)):
        b.rect(SLATE,x,y,x+4,15)
        b.rect(STEEL,x,y,x+2,14)
        b.line(SILVER,(x,y),(x+4,y))
        b.dot(GLASS,(x,y))
    b.line(LIGHT,(1,8),(8,1),(9,4),width=2)
    b.line(WHITE,(4,1),(8,1))
    b=d.cel("ink",5)
    b.poly(STEEL,(1,5),(4,2),(10,2),(14,5),(13,13),(9,14),(8,9),(6,14),(2,13))
    b.line(SILVER,(1,6),(4,2),(10,2),(13,5))
    b.line(INK,(3,7),(7,9),(12,7),width=3)
    b.line(FLAME,(3,7),(6,8))
    b.line(FLAME,(9,8),(12,7))
    b.line(GOLD,(7,2),(7,10),width=2)
    b.dot(WHITE,(7,3))
    b=d.cel("ink",6)
    b.poly(STEEL,(1,1),(13,1),(11,8),(4,8))
    b.poly(SLATE,(3,2),(12,2),(10,7),(5,7))
    b.line(SILVER,(1,1),(13,1))
    b.line(RED,(3,4),(9,3),(11,5),(13,3),(14,12),width=2)
    b.line(LIGHT,(4,4),(9,4),(11,5),(13,3),(14,10))
    b.line(BRASS,(2,14),(7,10),(11,14),width=3)
    b.line(GOLD,(3,13),(7,10),(10,13))
    b.dot(WHITE,(8,11),(14,13))
    b=d.cel("ink",7)
    b.poly(BLUE,(1,3),(5,3),(8,5),(11,3),(14,3),(14,12),(8,15),(1,12))
    b.line(LILAC,(1,3),(5,3),(8,5),(11,3),(14,3))
    b.line(GOLD,(8,5),(8,14))
    b.poly(BLOOD,(2,8),(6,5),(10,5),(14,8),(10,11),(6,11))
    b.ellipse(BLUSH,5,6,11,10)
    b.line(INK,(8,6),(8,10),width=2)
    b.dot(WHITE,(7,7))
    spark(b,12,2,PINK)
    b=d.cel("ink",8)
    b.poly(STEEL,(1,14),(1,6),(5,2),(10,2),(14,6),(14,14))
    b.line(SILVER,(1,12),(1,6),(5,2),(10,2),(14,6))
    b.poly(INK,(4,14),(4,7),(7,4),(11,7),(11,14))
    b.ellipse(GOLD,5,7,10,11)
    b.line(GOLD,(7,9),(7,14),width=2)
    b.dot(WHITE,(7,8),(6,9))
    spark(b,12,4,LIGHT)
    return d


def web(b,x,y,r,shade,lit):
    for u,v in ((0,-r),(r,0),(0,r),(-r,0),(r,r),(r,-r),(-r,r),(-r,-r)):
        b.line(shade,(x,y),(x+u,y+v))
    for i in range(1,4):
        a,bend=r*i//4,max(1,r*i//6)
        b.line(lit if i==2 else shade,(x,y-a),(x+bend,y-bend),(x+a,y),(x+bend,y+bend),
               (x,y+a),(x-bend,y+bend),(x-a,y),(x-bend,y-bend),(x,y-a))


def mirror(b,x,y,r,c):
    b.poly(c,(x-r,y),(x,y-r*3//2),(x+r,y),(x,y+r*3//2))


def seals():
    d=Drawing(24,24,count=4,clip="secrets",pivot=(12,12),loop=False)
    b=d.cel("ink",0)
    b.ellipse(POOL,2,3,21,21)
    web(b,11,11,10,WASH,ICE)
    b.ellipse(EDGE,7,6,15,16)
    b.ellipse(BLUE,8,6,14,12)
    b.line(PINK,(9,9),(11,7),(13,9))
    b.dot(GOLD,(9,13),(13,13),(10,14),(12,14))
    b=d.cel("ink",1)
    for x,y in ((1,6),(15,6),(8,2)):
        b.rect(INK,x,y,x+7,21)
        b.rect(SLATE,x+1,y+1,x+6,20)
        b.line(STEEL,(x+1,y+3),(x+1,19))
        for u in (x,x+3,x+6):
            b.rect(SILVER,u,y,u+1,y+2)
        b.line(FLAME,(x+3,y+5),(x+3,y+8))
        b.line(STEEL,(x+1,y+10),(x+4,y+10))
        b.dot(BRASS,(x+5,y+7))
        b.dot(WHITE,(x+3,y+5))
    b.poly(INK,(7,21),(8,15),(11,13),(14,15),(15,21))
    b.line(GOLD,(9,21),(10,16),(12,15),(13,17),(14,21))
    b=d.cel("ink",2)
    b.poly(EDGE,(1,10),(5,9),(8,3),(15,3),(17,9),(22,10),(20,21),(3,21))
    b.poly(RED,(2,12),(8,12),(9,5),(12,9),(16,2),(17,11),(21,12),(17,19),(5,19))
    b.poly(FLAME,(4,13),(9,13),(10,8),(13,12),(15,6),(15,14),(19,13),(15,17),(9,17))
    b.line(SUN,(7,15),(12,13),(14,15),(16,13),width=2)
    b.line(STEEL,(1,11),(6,19),(17,19),(22,11),width=2)
    b.line(BRASS,(4,20),(19,20))
    spark(b,5,6)
    b=d.cel("ink",3)
    for r,c in ((7,SILVER),(6,BLUE),(5,RED),(4,BLOOD),(3,ASH)):
        mirror(b,12,12,r,c)
    b.line(PINK,(8,11),(12,5),(15,8))
    b.line(BLUSH,(14,9),(11,12),(13,13),(11,17))
    b.line(GOLD,(2,19),(7,14),(6,21))
    b.line(GOLD,(17,14),(21,19),(18,21))
    spark(b,17,5,PINK,2)
    return d

def flame(b,x,y,glow):
    deep,face,lip,core=glow
    b.ellipse(deep,x-9,y-14,x+9,y+3)
    b.ellipse(face,x-6,y-11,x+6,y)
    b.poly(lip,(x-4,y),(x-3,y-9),(x,y-6),(x+3,y-16),(x+4,y-4),(x+2,y))
    b.poly(core,(x-2,y),(x,y-7),(x+2,y))
    b.line(WHITE,(x,y-3),(x,y))
    b.poly(INK,(x-7,y),(x+7,y),(x+4,y+4),(x-3,y+4))
    b.line(lip,(x-6,y),(x+6,y))
    b.line(face,(x-4,y+2),(x+4,y+2))
    b.line(SLATE,(x-2,y+5),(x+2,y+5))
    b.dot(core,(x-2,y-14),(x+5,y-11),(x-4,y-18))


def masonry(b,rng,row,cols):
    deep,wall,edge,seam=cols
    y0=row*13
    for i in range(-1,11):
        u=i*27 + (row%2)*14
        lit=rng.choice((edge,wall,wall))
        b.rect(wall,u,y0,u+25,y0+11)
        b.line(edge,(u+1,y0+1),(u+25,y0+1))
        b.line(lit,(u,y0+3),(u,y0+8))
        b.line(deep,(u+24,y0+10),(u+25,y0+6))
        if rng.randrange(3)==1:
            b.line(deep,(u+15,y0),(u+13,y0+5),(u+16,y0+6))
            b.line(edge,(u+14,y0+5),(u+17,y0+6))
        b.dot(seam if i%7==0 else edge,(u+6,y0+2))


def pillar(b,rng,x,cols):
    deep,wall,edge,seam=cols
    b.rect(INK,x-14,0,x+14,171)
    b.rect(deep,x-12,0,x+12,168)
    b.rect(wall,x-8,0,x+6,166)
    b.line(edge,(x-8,0),(x-8,166),width=2)
    b.line(INK,(x+6,0),(x+6,164))
    b.line(edge,(x+10,0),(x+10,164))
    for j in (20,64,108,151,159):
        b.rect(INK,x-14,j,x+14,j+9)
        b.rect(edge,x-13,j+1,x+13,j+7)
        b.rect(wall,x-7,j+1,x+9,j+6)
        b.line(seam,(x-13,j+1),(x+13,j+1))
        b.dot(seam,(x-12,j+2),(x-12,j+3))
        b.line(deep,(x-11,j+6),(x+12,j+6))
        b.line(edge,(x-12,j+11),(x+12,j+11))
    for _ in range(20):
        u,v=x+rng.randrange(-7,7),rng.randrange(12,164)
        b.line(deep,(u,v),(u-2,v+2))
        b.dot(edge,(u,v+2))


def terrace(b,rng,cols,glow):
    deep,wall,edge,seam=cols
    b.rect(INK,0,162,255,231)
    for y in (162,166,171,177):
        b.line(edge,(0,y),(255,y))
        b.line(wall,(0,y+1),(255,y+1))
        r=(y-152)//2
        b.line(glow[1],(128-r,y),(128+r,y))
        b.line(glow[0],(125-r,y+1),(131+r,y+1))
        b.dot(glow[2],(129+r//2,y))
    b.rect(deep,0,179,255,231)
    for j in range(7):
        y=179+j*7
        for i in range(-1,13):
            x=i*22+11*(j%2)
            b.rect(wall,x,y,x+20,y+5)
            b.line(edge,(x+1,y),(x+3+rng.randrange(15),y))
            b.line(INK,(x+3,y+5),(x+20,y+5))
            b.dot(edge,(x+15,y+3))
    for _ in range(18):
        x,y=rng.randrange(111,138),rng.randrange(179,208)
        b.line(glow[0],(x,y),(x+rng.randrange(2,7),y))
    for x,y,n in ((122,180,4),(131,182,2),(126,186,3),(133,190,1),(120,193,2),(124,198,2)):
        b.line(glow[1],(x,y),(x+n,y))
    for _ in range(44):
        x,y=rng.randrange(253),rng.randrange(193,232)
        b.ellipse(INK,x-6,y-2,x+7,y+3)
        b.line(wall,(x-5,y-1),(x+4,y-1))
        b.dot(edge,(x-2,y-2))


def hollow(b,rng,cols,glow):
    deep,wall,edge,seam=cols
    for r,c in ((66,deep),(60,wall),(56,edge),(52,wall),(47,INK)):
        b.ellipse(c,128-r,122-r,128+r,122+r)
        b.rect(c,128-r,122,128+r,163)
    for x in (93,128,165):
        y=rng.randrange(65,118)
        b.poly(deep,(x-19,161),(x-13,y+15),(x-8,y),(x+13,y+15),(x+17,160))
        b.line(wall,(x-8,y),(x+3,y+30),(x+15,146),width=2)
        b.line(edge,(x+5,y+29),(x+13,145))
    for side in (-1,1):
        for i in range(8):
            x=128+side*rng.randrange(51,78)
            y=rng.randrange(110,154)
            b.line(deep,(x,73),(x-side*12,y-19),(x+side*7,y+15),width=9)
            b.line(edge,(x,73),(x-side*12,y-19),(x+side*7,y+15),width=2)
            b.line(FERN,(x,74),(x-side*16,y-14),(x-side*19,y+6))
            b.dot(LEAF,(x-side*19,y+6))
    web(b,128,115,48,wall,edge)
    web(b,128,115,24,WASH,ICE)
    for x,y in ((104,104),(113,120),(145,115),(153,131)):
        b.line(WASH,(x,83),(x,y))
        b.ellipse(TIDE,x-4,y-6,x+4,y+6)
        b.ellipse(WASH,x-3,y-4,x+2,y+4)
        b.line(ICE,(x-3,y-1),(x+2,y-3))
    for x in (88,168):
        flame(b,x,148,glow)
    jewel(b,128,115,7,10,BLUE,LILAC,PINK)
    spark(b,126,111,GLASS,2)
    for x,y in ((106,131),(119,89),(138,93),(155,101)):
        spark(b,x,y,ICE)


def rampart(b,rng,cols,glow):
    deep,wall,edge,seam=cols
    for r,c in ((60,deep),(56,edge),(54,wall),(49,INK),(47,edge),(43,INK)):
        b.ellipse(c,128-r,129-r,128+r,129+r)
        b.rect(c,128-r,129,128+r,161)
    for y,c in ((111,"#322336"),(131,"#543138"),(143,"#743737"),(158,"#c65838")):
        b.rect(c,89,y,167,163)
    for x in range(90,169,10):
        y=127-int(max(0,42**2-(x-128)**2)**.5)
        b.rect(INK,x-2,y,x+2,161)
        b.line(edge,(x-1,y),(x-1,151))
        b.line(BRASS,(x+1,144),(x+1,161))
    for y in (113,131,152):
        b.rect(INK,85,y,171,y+6)
        b.line(wall,(86,y+1),(170,y+1))
        for x in range(90,169,10):
            b.dot(BRASS,(x,y+3))
    for side in (-1,1):
        for i in range(12):
            x,y=128+side*(4+i*5),133-i*i//3
            b.ellipse(INK,x-5,y-4,x+4,y+4)
            b.line(STEEL,(x-3,y),(x,y-3),(x+3,y))
            b.line(RUST,(x-3,y+1),(x,y+3),(x+2,y+2))
        flame(b,128+side*51,134,glow)
        b.poly(BLOOD,(128+side*70,68),(128+side*86,68),(128+side*86,123),(128+side*78,134),(128+side*70,123))
        b.line(GOLD,(128+side*70,74),(128+side*70,122),(128+side*78,133),(128+side*86,122))
        x=128+side*78
        b.line(OAK,(x-8,68),(x+8,68),width=4)
        b.line(GOLD,(x-8,67),(x+8,67))
        b.line(COAL,(x-4,69),(x-4,119),width=2)
        b.line(RED,(x+4,69),(x+4,120),width=2)
        b.ellipse(GOLD,x-6,92,x+6,104)
        b.ellipse(COAL,x-5,93,x+5,103)
        b.line(LIGHT,(x,95),(x,110),width=2)
        b.line(LIGHT,(x,108),(x+4,108))
        b.dot(WHITE,(x,95))
        for y in (81,115):
            b.dot(GOLD,(x,y))
    b.ellipse(BRASS,119,124,137,142)
    b.ellipse(RUST,121,126,135,140)
    b.ellipse(INK,125,128,131,133)
    b.line(INK,(128,131),(128,138),width=3)
    b.line(LIGHT,(120,129),(123,126),(128,125))
    b.dot(WHITE,(124,126),(122,128))


def crucible(b,rng,cols,glow):
    deep,wall,edge,seam=cols
    b.poly(INK,(65,85),(99,64),(153,70),(182,88),(173,153),(80,151))
    for x in (96,110,128,144,159):
        y=rng.randrange(77,98)
        w=rng.randrange(1,6)
        b.rect("#8b2828",x-w-2,y,x+w+2,154)
        b.rect(RED,x-w,y+2,x+w,153)
        b.line(FLAME,(x-1,y+2),(x-1,153),width=2)
        b.line(LIGHT,(x,y+11),(x,152))
        b.rect(INK,x-w-6,y-11,x+w+6,y)
        b.rect(wall,x-w-5,y-10,x+w+5,y-2)
        b.rect(edge,x-w-5,y-7,x+w+5,y-5)
        b.rect(deep,x-w-3,y-4,x+w+3,y-1)
        b.line(BRASS,(x-w-2,y),(x+w+2,y))
        b.line(LIGHT,(x-w+1,y+1),(x+w-1,y+1))
        b.dot(GOLD,(x-w-4,y-6),(x+w+4,y-6))
        for i in range(4):
            t=rng.randrange(y+8,137)
            b.line(RED,(x-1,t),(x+1,t+2))
    for side in (-1,1):
        x=128+side*52
        for y in range(136,35,-24):
            b.poly(deep,(x-12,y-25),(x+7,y-28),(x+11,y-3),(x+5,y+10),(x-10,y+6))
            b.line(edge,(x-11,y-25),(x-10,y+6),(x+5,y+10))
            b.line(BRASS,(x+side*-9,y-24),(x+side*-8,y+5))
        b.line(INK,(x,76),(x-side*18,133),width=6)
        b.line(BRASS,(x,76),(x-side*18,133))
        for i in range(10):
            u,v=x-side*2*i,76+6*i
            b.ellipse(BRASS,u-2,v-3,u+2,v+3)
            b.ellipse(OAK,u-1,v-2,u+1,v+2)
            b.dot(GOLD,(u+1,v+1))
    b.poly(INK,(65,129),(191,129),(168,163),(88,163))
    b.poly(wall,(70,131),(186,131),(164,158),(92,158))
    b.ellipse(BRASS,65,123,191,139)
    b.ellipse(RED,68,124,188,136)
    b.ellipse(FLAME,71,125,185,134)
    b.ellipse(LIGHT,79,127,179,132)
    for x in (83,98,115,129,143,158,174):
        b.line(edge,(x,139),(x+(128-x)//6,157),width=4)
        b.dot(FLAME,(x,143))
    for _ in range(24):
        x,y=rng.randrange(85,170),rng.randrange(98,133)
        b.line(GOLD,(x,y),(x+y%2,y-2))
    b.line(FLAME,(120,135),(126,140),(122,147),(132,158),(130,161),width=3)
    b.line(LIGHT,(120,135),(126,140),(122,147),(132,158),(130,161))


def cell(b,rng,cols,glow):
    for x,y,r in ((82,122,18),(174,122,18),(128,116,44)):
        for off,c in ((0,INK),(2,STEEL),(4,SLATE),(8,BRASS),(9,INK),(11,BLOOD),(14,ASH)):
            mirror(b,x,y,r-off,c)
    for k in (-1,1):
        x=128+k*24
        b.line(BLUSH,(x,109),(128,72),(128-k*4,78))
        b.line(BLOOD,(x,117),(x-k*2,131),(128,159))
        b.line(SLATE,(128+k*40,116),(128+k*31,118),(128+k*26,106))
        flame(b,128+k*54,143,glow)
        for j in range(8):
            x=128+k*rng.randrange(35,64)
            y=rng.randrange(75,150)
            jewel(b,x,y,3,5,BLUE,BLOOD,BLUSH)
    for j in range(4):
        x=115+4*j
        b.line(BLOOD,(x,114),(x+13,94))
        b.line(RED,(x-5,122),(x-2,118))
    mirror(b,128,115,16,RED)
    mirror(b,128,115,14,COAL)
    mirror(b,128,115,11,INK)
    b.line(BLUSH,(141,101),(125,115),(131,117),(124,139),width=3)
    b.line(PINK,(141,101),(125,115),(131,117),(124,139))
    b.line(BLUSH,(131,106),(125,102),(115,105),(111,101))
    b.line(BLUSH,(129,123),(120,125),(114,132))
    spark(b,130,117,WHITE,2)
    b.line(BLUSH,(129,117),(140,118),(144,127))


def chamber(i):
    d=Drawing(256,232,pivot=(128,184),clip=HALLS[i])
    b=d.cel()
    rng=random.Random(826+i)
    cols=(
        ("#10212c","#172f3d","#234052","#315a62"),
        ("#1b1825","#2b2736","#3c3540","#61515a"),
        ("#181529","#2e2234","#4a303e","#684449"),
        ("#22162d","#371c35","#53263f","#76475f"),
    )[i]
    glow=(
        ("#1b3d4a",TIDE,WASH,GLASS),
        (OAK,RUST,FLAME,WHITE),
        (OAK,COAL,FLAME,SUN),
        (BLOOD,RED,BLUSH,PINK),
    )[i]
    b.rect(cols[0],0,0,255,231)
    for row in range(14):
        masonry(b,rng,row,cols)
    d.add_layer("relief")
    b=d.cel("relief")
    for x in (17,54,202,239):
        pillar(b,rng,x,cols)
    (hollow,rampart,crucible,cell)[i](b,rng,cols,glow)
    d.add_layer("ground")
    b=d.cel("ground")
    terrace(b,rng,cols,glow)
    for k in (-1,1):
        flame(b,128+k*94,157,glow)
        for _ in range(12):
            x=128+k*rng.randrange(61,124)
            y=rng.randrange(160,177)
            b.ellipse(INK,x-6,y-3,x+5,y+1)
            b.line(cols[2],(x-5,y-2),(x,y-3),(x+2,y-2))
            if i==0:
                b.line(FERN,(x-4,y),(x-5,y-4))
                b.dot(LEAF,(x-5,y-5))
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="secret-chambers-"))
    out.mkdir(exist_ok=True, parents=True)
    total = 0
    for doc in (seals(),studies(),*(chamber(i) for i in range(4))):
        name = doc.clip
        cols = doc.count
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
        zoom = 2 if name in HALLS else 5
        image.resize((image.width*zoom, image.height*zoom), Image.Resampling.NEAREST).save(out / file)
        folder = "library" if name=="challenge-studies" else "four-paths"
        target = name.replace("-", "_")+".png" if name in HALLS else file
        total += publish(image, PUBLIC / folder / target, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
