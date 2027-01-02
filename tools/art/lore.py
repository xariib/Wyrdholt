"""Eight runes, eight relics, twelve runewords and two trail tools for Wyrdholt.

python -B tools/art/lore.py [--ship | --check] [--proof PATH]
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
RUNES = ("thorns", "venom", "embers", "shelter", "precision", "hunger", "echoes", "unity")
RELICS = ("bloodfang", "thornheart", "stormglass", "ashenHourglass",
          "moonstone", "ironSoul", "executionersEye", "phoenixFeather")
WORDS = ("brierCrown", "cinderVeil", "duskFeast", "strikingGlass", "rootsong", "twinFangs",
         "wildfire", "winterKeep", "blackSun", "warmHearth", "graveToll", "wovenOath")
LORE = (*RUNES,*RELICS,*WORDS,"treasureMap","enchantedCompass")
# The same hues reappear in the small socket indicators.
LIME,VIOLET,ORANGE,CYAN,YELLOW,ROSE,INDIGO,JADE = (
    "#a6d75a","#d492ec","#ff8a45","#8cdbea","#ffdb69","#ff5b73","#9b9eff","#60ead0"
)
RAMP = (
    (FERN,LIME,MINT), (BLUE,VIOLET,PINK), (COAL,ORANGE,SUN), (TIDE,CYAN,GLASS),
    (RUST,YELLOW,WHITE), (WINE,ROSE,BLUSH), (BLUE,INDIGO,PINK), (TIDE,JADE,GLASS),
)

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


# Each fracture plane follows its main stroke. Motifs at the lower point
# distinguish the runestones from relics even without their separate hues.
FACES = (
    ((4,9),(9,2),(15,3),(20,9),(19,18),(11,21),(4,16)),
    ((4,6),(10,2),(20,4),(18,13),(13,21),(7,18),(3,12)),
    ((3,15),(6,5),(14,1),(20,8),(20,17),(14,21),(6,20)),
    ((3,5),(11,1),(20,5),(20,15),(12,22),(4,15),(3,12)),
    ((3,12),(8,5),(13,1),(21,10),(20,14),(12,21),(6,18)),
    ((4,3),(12,5),(19,3),(21,10),(14,21),(7,18),(3,12)),
    ((3,9),(8,2),(16,2),(21,9),(20,17),(14,21),(5,18)),
    ((3,7),(9,2),(14,2),(20,6),(20,16),(12,21),(3,16)),
)
STROKES = (
    (((11,17),(11,5)),((11,13),(7,10),(7,8)),((11,10),(15,7)),((11,15),(16,12),(16,10))),
    (((15,6),(9,6),(9,10),(14,10),(14,14),(10,16)),((10,6),(7,9))),
    (((8,17),(8,11),(12,14),(12,6),(16,10),(16,15),(13,18)),),
    (((7,11),(12,6),(16,10)),((7,14),(12,9),(16,13)),((12,9),(12,17))),
    (((7,12),(16,12)),((12,6),(16,11),(12,16),(8,11),(12,6)),),
    (((8,7),(10,14),(12,16),(16,7)),((7,10),(10,10)),((14,10),(17,10))),
    (((12,5),(9,8),(9,14),(13,17)),((14,7),(16,9),(16,13),(14,15)),((12,11),(13,11))),
    (((7,9),(12,6),(16,9),(7,15),(7,9)),((16,9),(16,15),(7,9)),),
)


def rune(b,i):
    rim,face,light=RAMP[i]
    p=FACES[i]
    b.poly(INK,*p)
    b.line(INK,*p,p[0],width=3)
    b.poly(SLATE,*p)
    b.line(rim,*p,p[0],width=2)
    b.line(STEEL,*p[:3])
    b.line(face,p[-2],p[-3])
    b.line(face,p[0],p[1])
    b.poly(EDGE,*[(12+int((x-12)*.78),11+int((y-11)*.78)) for x,y in p])
    for stroke in STROKES[i]:
        b.line(INK,*stroke,width=4)
    for stroke in STROKES[i]:
        b.line(face,*stroke,width=2)
        b.line(light,*stroke)
    b.dot(light,p[1],p[-3])
    b.dot(BRASS,p[3],p[-1])


def fang(b,x,y):
    # A heavy enamel cusp with gold filigree across the root.
    b.poly(INK,(x,y+12),(x+3,y+3),(x+2,y),(x+10,y-4),(x+10,y+2),(x+6,y+9))
    b.poly(STEEL,(x,y+11),(x+4,y+3),(x+3,y),(x+9,y-3),(x+9,y+2),(x+5,y+9))
    b.poly(WHITE,(x,y+11),(x+4,y+4),(x+3,y),(x+7,y-1),(x+7,y+3),(x+4,y+8))
    b.line(LIGHT,(x+2,y+2),(x+9,y-1),width=2)
    b.line(BRASS,(x+3,y+3),(x+9,y))
    b.line(GOLD,(x+4,y+5),(x+8,y+3))


def drop(b,x,y):
    b.poly(COAL,(x-3,y),(x,y-6),(x+3,y),(x+1,y+3),(x-2,y+3))
    b.poly(ROSE,(x-2,y),(x,y-5),(x+1,y),(x-1,y+2))
    b.dot(PINK,(x-1,y))


def relics(d):
    def cel(i):
        return d.cel("ink",len(RUNES)+i)
    # Bloodfang
    b=cel(0)
    b.line(BRASS,(3,6),(8,9),(15,8),(20,2))
    b.line(LIGHT,(4,6),(9,8),(15,7))
    b.dot(GOLD,(4,5),(16,6),(19,3))
    fang(b,5,10)
    jewel(b,10,9,3,4,WINE,ROSE,PINK)
    drop(b,18,18)
    # Thornheart
    b=cel(1)
    b.poly(FERN,(2,6),(7,5),(6,1),(12,6),(19,3),(18,10),(22,9),(19,15),(12,21),(3,14))
    for k in (-1,1):
        b.line(LIME,(12,19),(12+k*7,12),(12+k*8,7),(12+k*5,9))
        b.line(GREEN,(12+k*5,14),(12+k*10,12))
        b.ellipse(WINE,10+3*k-3,5,10+3*k+6,14)
    b.poly(BLOOD,(5,10),(8,6),(12,10),(16,6),(18,11),(12,18))
    b.poly(ROSE,(6,10),(8,7),(13,11),(16,7),(16,11),(11,15))
    b.line(PINK,(7,10),(8,8),(10,9))
    b.line(LIME,(8,18),(12,14),(16,17))
    spark(b,17,5,MINT)
    # Stormglass
    b=cel(2)
    b.poly(TIDE,(5,8),(10,1),(17,3),(20,10),(14,20),(6,18))
    b.poly(WASH,(6,8),(10,2),(14,4),(10,9),(8,15))
    b.line(CYAN,(5,8),(10,1),(17,3),(20,10))
    b.line(SEA,(17,4),(14,9),(14,19))
    b.line(BRASS,(3,14),(6,20),(17,20),(20,14),width=2)
    b.line(YELLOW,(4,14),(7,19),(15,19))
    b.poly(LIGHT,(14,2),(7,12),(11,12),(9,18),(18,8),(13,8))
    b.line(BRASS,(11,16),(18,8))
    b.line(WHITE,(13,5),(9,11),(14,10),(10,16))
    spark(b,5,6,CYAN,2)
    # Ashen Hourglass
    b=cel(3)
    for k in (-1,1):
        b.rect(OAK,11+k*8,4,12+k*8,19)
        b.line(BRASS,(11+k*8,5),(11+k*8,18))
    for y in (3,19):
        b.rect(BRASS,3,y,20,y+2)
        b.line(LIGHT,(3,y),(17,y))
        b.dot(WHITE,(4,y))
        b.dot(RUST,(6,y+1),(17,y+1))
    for k in (-1,1):
        b.poly(POOL,(6,11+k*5),(17,11+k*5),(12,12))
        b.line(STEEL,(6,11+k*5),(11,12),(16,11+k*5))
        b.line(SILVER,(6,11+k*5),(8,11+k*3))
    b.line(COAL,(6,18),(17,18),width=2)
    b.poly(ORANGE,(7,17),(11,14),(16,17))
    b.line(SUN,(9,8),(13,8),(11,10),(9,8))
    b.line(WHITE,(9,7),(13,7))
    b.line(LIGHT,(6,17),(10,15),(13,15))
    b.dot(ORANGE,(11,11),(11,13))
    # Moonstone
    b=cel(4)
    b.ellipse(BLUE,2,2,20,20)
    b.ellipse(CYAN,2,3,18,19)
    b.ellipse(GLASS,3,3,18,17)
    b.ellipse(INK,8,1,22,15)
    b.line(CYAN,(3,13),(7,17),(14,18))
    b.line(INDIGO,(5,17),(10,19),(14,19))
    b.line(SILVER,(5,10),(7,13))
    jewel(b,15,10,4,6,BLUE,INDIGO,GLASS)
    spark(b,8,4,GLASS,2)
    spark(b,21,5,PINK)
    # Iron Soul
    b=cel(5)
    b.poly(EDGE,(3,9),(6,5),(12,2),(18,5),(20,10),(20,18),(12,22),(4,17))
    b.poly(STEEL,(4,9),(7,5),(12,3),(17,5),(19,10),(18,18),(12,20),(5,17))
    b.line(SILVER,(4,9),(7,5),(12,3),(14,4),width=2)
    b.poly(SLATE,(12,3),(18,8),(18,17),(12,20))
    b.poly(INK,(6,9),(12,12),(18,9),(17,14),(12,18),(7,14))
    b.line(CYAN,(7,11),(11,13))
    b.line(CYAN,(17,11),(13,13))
    b.line(GOLD,(12,2),(12,17),width=2)
    b.line(LIGHT,(12,4),(12,12))
    jewel(b,12,6,2,3,TIDE,CYAN,GLASS)
    # Executioner's Eye
    b=cel(6)
    b.poly(ASH,(1,12),(8,6),(15,6),(22,12),(14,18),(8,18))
    b.poly(LIGHT,(2,12),(9,7),(14,7),(21,12),(14,16),(9,16))
    b.ellipse(COAL,7,7,16,16)
    b.ellipse(ORANGE,8,7,15,14)
    b.poly(INK,(10,12),(12,7),(13,12),(12,16))
    b.line(GOLD,(3,8),(11,4),(20,8))
    b.line(BRASS,(6,17),(11,20),(18,17))
    b.line(WHITE,(2,11),(7,8))
    b.line(ROSE,(12,18),(12,20))
    for x in (4,11,18):
        b.line(ROSE,(x,6),(x-1,2))
    spark(b,9,10,WHITE)
    # Phoenix Feather
    b=cel(7)
    b.poly(COAL,(4,17),(7,6),(10,10),(14,2),(15,6),(21,1),(20,10),(16,14),(17,15),(9,19))
    b.poly(ORANGE,(6,17),(8,10),(11,12),(13,7),(14,9),(20,3),(18,10),(12,15),(15,15),(9,17))
    b.line(SUN,(5,19),(11,13),(13,13),(17,8),width=2)
    b.line(LIGHT,(3,21),(16,9))
    b.line(BLOOD,(10,10),(6,16))
    b.line(ROSE,(4,11),(5,6))
    spark(b,9,4,LIGHT)
    spark(b,18,16,ORANGE)

def words(d):
    def cel(i):
        return d.cel("ink",len(RUNES)+len(RELICS)+i)
    # Brier Crown
    b=cel(0)
    b.poly(FERN,(2,6),(8,12),(12,4),(15,12),(22,6),(18,19),(5,19))
    b.line(GREEN,(3,6),(6,13),(12,6),(17,13),(21,6),width=2)
    b.line(LIME,(3,6),(8,13),(12,6),(15,13),(20,6))
    b.line(LIME,(6,17),(17,15))
    b.line(MINT,(3,10),(6,11))
    b.line(MINT,(17,11),(20,10))
    b.line(JADE,(6,15),(17,17))
    b.line(LIGHT,(6,19),(17,19))
    for x,y in ((3,5),(12,4),(20,5)):
        jewel(b,x,y,2,3,BLUE,VIOLET,PINK)
    jewel(b,12,16,2,3,TIDE,CYAN,GLASS)
    # Cinder Veil
    b=cel(1)
    b.poly(TIDE,(1,19),(6,7),(11,2),(18,7),(19,14),(22,19),(16,21),(11,19),(6,21))
    b.line(JADE,(2,19),(7,7),(11,3),(16,6),(19,14))
    b.poly(INK,(5,17),(10,6),(13,6),(18,16),(12,20))
    b.poly(COAL,(7,14),(8,9),(11,13),(14,7),(16,14),(13,18),(9,17))
    b.poly(ORANGE,(8,14),(11,14),(13,10),(14,14),(11,17))
    b.line(SUN,(10,15),(12,14))
    b.line(WASH,(5,17),(10,6),(13,6),(17,13))
    b.line(CYAN,(4,18),(8,18),(10,20))
    b.line(CYAN,(14,20),(16,18),(19,18))
    spark(b,11,4,CYAN)
    # Dusk Feast
    b=cel(2)
    b.poly(BLUE,(4,6),(19,6),(17,13),(13,15),(13,18),(17,20),(7,20),(10,18),(10,15),(5,13))
    b.line(VIOLET,(4,6),(7,13),(12,15),(16,13),(19,6),width=2)
    b.ellipse(WINE,4,4,19,8)
    b.line(JADE,(4,6),(7,8),(17,8),(19,6))
    b.line(ROSE,(6,5),(12,5))
    b.line(LIGHT,(6,20),(17,20))
    b.line(VIOLET,(18,3),(20,1),(21,6),(16,12),(9,14),(12,17),(16,17),width=2)
    b.line(PINK,(20,4),(16,10))
    b.dot(ROSE,(17,17))
    b.line(BLUE,(20,4),(20,6),(15,12))
    b.dot(WHITE,(14,16),(6,8),(19,3))
    # Striking Glass
    b=cel(3)
    for r,c in ((10,SLATE),(9,CYAN),(8,BLUE),(6,INDIGO),(3,EDGE)):
        b.poly(c,(12-r,12),(12,12-r),(12+r,12),(12,12+r))
    b.line(GLASS,(5,12),(12,5))
    b.line(BRASS,(2,21),(21,3),width=2)
    b.line(YELLOW,(2,20),(19,3))
    b.poly(YELLOW,(13,3),(21,2),(20,10),(18,6))
    b.line(WHITE,(15,4),(20,3),(19,6))
    b.line(YELLOW,(3,16),(3,19),(7,19))
    spark(b,11,11,WHITE)
    # Rootsong
    b=cel(4)
    for x,y in ((6,8),(15,8),(10,5)):
        b.ellipse(FERN,x-4,y-4,x+5,y+5)
        b.line(LIME,(x-4,y),(x-3,y-3),(x+2,y-3),(x+4,y))
        b.line(JADE,(x,y+3),(x+3,y+1))
    b.line(BRASS,(5,20),(11,17),(11,10),(7,8),width=2)
    b.line(LIGHT,(17,8),(12,12),(12,15),(15,18),(19,19))
    b.line(LIME,(12,18),(12,21))
    b.line(LIME,(3,10),(7,11),(4,7))
    b.line(LIME,(12,6),(16,7),(19,5))
    b.line(GREEN,(3,17),(6,19),(12,15),(17,19),(21,16))
    jewel(b,12,10,3,4,WINE,ROSE,PINK)
    # Twin Fangs
    b=cel(5)
    b.poly(BLUE,(1,4),(7,3),(12,5),(16,3),(21,4),(21,13),(12,10),(1,13))
    for k in (-1,1):
        x=11+k*5
        b.poly(INDIGO,(x-4,9),(x+3,9),(x+k*2,16),(11+k,21),(x-k*2,15))
        b.poly(WHITE,(x-2,9),(x+2,9),(x,16),(11+k,21))
        b.line(VIOLET,(x-3,8),(x+2,8),width=2)
        b.line(YELLOW,(x-k*2,6),(x+k*2,4))
    b.line(PINK,(3,4),(8,4))
    jewel(b,11,8,2,3,BLOOD,GOLD,WHITE)
    # Wildfire
    b=cel(6)
    b.poly(WINE,(1,13),(4,7),(6,11),(12,1),(15,8),(21,5),(18,12),(22,12),(16,20),(8,21))
    b.poly(ORANGE,(3,14),(7,15),(8,9),(12,5),(13,12),(18,8),(16,14),(19,14),(14,19),(7,18))
    b.poly(SUN,(7,15),(10,14),(12,9),(13,14),(15,14),(13,17),(9,18))
    b.line(BLUE,(4,18),(11,20),(16,14),(10,11),(6,13),(5,17),(9,15),width=3)
    b.line(VIOLET,(4,18),(11,20),(16,14),(10,11),(6,13),(5,17),(9,15))
    b.line(INDIGO,(11,20),(16,18),(21,15))
    b.dot(PINK,(8,15))
    spark(b,4,5,ORANGE)
    # Winter Keep
    b=cel(7)
    for x,y in ((2,8),(15,8),(8,4)):
        b.rect(TIDE,x,y,x+6,19)
        b.rect(WASH,x,y,x+3,16)
        b.line(CYAN,(x,y+2),(x,17))
        for u in (x,x+3,x+5):
            b.rect(GLASS,u,y,u+1,y+2)
        b.line(YELLOW,(x+3,y+4),(x+3,y+6))
        b.line(CYAN,(x+5,y+2),(x+5,y+5))
    b.poly(INK,(8,20),(9,15),(12,13),(14,15),(15,20))
    b.line(JADE,(7,19),(8,15),(12,12),(15,15),(16,19))
    b.line(CYAN,(2,19),(21,19))
    b.line(GLASS,(2,9),(7,9))
    b.dot(WHITE,(7,12),(18,16))
    spark(b,17,4,GLASS)
    # Black Sun
    b=cel(8)
    for dx,dy in ((-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)):
        x,y=12+dx*6,12+dy*6
        b.poly(BLOOD,(x+dy*3,y-dx*3),(x-dy*2,y+dx*2),(x+dx*4,y+dy*4))
        b.line(ORANGE,(x,y),(x+dx*3,y+dy*3))
    b.ellipse(ROSE,4,4,20,20)
    b.ellipse(YELLOW,5,5,18,18)
    b.ellipse(INK,7,6,18,17)
    b.dot(LIGHT,(6,10),(9,17),(16,7))
    spark(b,7,8,YELLOW,2)
    # Warm Hearth
    b=cel(9)
    b.rect(ASH,4,10,19,20)
    b.line(STEEL,(4,20),(4,9),(12,5),(19,10),(19,20),width=2)
    b.line(CYAN,(2,10),(11,3),(21,10),width=2)
    b.line(GLASS,(1,10),(11,3))
    b.poly(BLOOD,(6,16),(8,12),(10,14),(13,7),(16,13),(17,17),(14,20),(9,20))
    b.poly(ORANGE,(7,16),(9,14),(10,16),(13,11),(15,17),(11,19))
    b.line(WHITE,(10,17),(12,15),(13,17),width=2)
    b.line(BRASS,(4,20),(20,20),width=2)
    b.line(LIGHT,(4,19),(14,19))
    # Grave Toll
    b=cel(10)
    jewel(b,12,5,2,4,SLATE,VIOLET,WHITE)
    b.ellipse(BLOOD,9,16,15,21)
    b.line(ROSE,(10,20),(13,20))
    b.line(ROSE,(9,18),(14,18))
    b.poly(BLUE,(3,17),(6,12),(7,7),(11,4),(15,5),(18,13),(21,17))
    b.line(INDIGO,(4,16),(7,11),(8,7),(11,5),(14,5),width=2)
    b.line(PINK,(9,7),(8,11))
    b.line(VIOLET,(3,17),(20,17),width=2)
    b.line(LIME,(2,11),(8,15),(16,11),(19,6))
    b.line(LIME,(7,15),(6,12))
    b.line(LIME,(15,12),(19,11))
    jewel(b,12,12,2,3,BLOOD,ROSE,PINK)
    # Woven Oath
    b=cel(11)
    loops=(((12,2),(20,15),(4,15),(12,2)),
           ((3,9),(20,9),(12,21),(3,9)),
           ((4,6),(18,18),(20,6),(6,18),(4,6)))
    for c,path in zip((JADE,INDIGO,YELLOW),loops):
        b.line(INK,*path,width=4)
        b.line(c,*path,width=2)
        b.dot(WHITE,path[0],path[1])
    b.line(JADE,(4,15),(10,15))
    b.line(YELLOW,(6,18),(11,14))
    b.line(INDIGO,(12,9),(18,9))
    jewel(b,12,12,3,4,SLATE,JADE,GLASS)


def travel(d):
    b=d.cel("ink",LORE.index("treasureMap"))
    b.poly(RUST,(2,3),(8,5),(15,2),(21,5),(21,20),(15,18),(9,21),(2,19))
    b.poly(LIGHT,(3,4),(8,6),(15,3),(20,6),(20,18),(15,16),(8,19),(3,18))
    b.poly(GOLD,(8,6),(14,3),(14,16),(8,19))
    b.line(WHITE,(3,5),(3,17))
    b.line(WHITE,(8,6),(8,12))
    b.line(BRASS,(8,14),(8,18))
    b.line(WHITE,(14,4),(14,15))
    b.poly(FERN,(4,11),(6,7),(8,11))
    b.line(GREEN,(4,16),(8,14),(10,16))
    b.line(BRASS,(7,16),(8,13),(11,12))
    b.dot(ASH,(6,16),(8,13),(10,12),(13,10),(15,9))
    b.line(COAL,(14,6),(18,10),width=2)
    b.line(COAL,(14,10),(18,6),width=2)
    b=d.cel("ink",LORE.index("enchantedCompass"))
    b.ellipse(GOLD,9,1,14,6)
    b.ellipse(INK,10,2,13,5)
    for r,c in ((10,RUST),(9,LIGHT),(8,BRASS),(7,TIDE),(6,POOL)):
        b.ellipse(c,12-r,13-r,12+r,13+r)
    b.line(WASH,(8,10),(16,16))
    b.line(CYAN,(12,7),(12,19))
    b.line(CYAN,(6,13),(18,13))
    b.poly(ROSE,(18,7),(13,15),(10,12))
    b.poly(GLASS,(10,12),(13,15),(6,19))
    b.rect(GOLD,11,12,13,14)
    b.dot(WHITE,(12,13))
    spark(b,5,6,YELLOW)


def atlas():
    d=Drawing(24,24,count=len(LORE),clip="lore",pivot=(12,12),loop=False)
    for i in range(len(RUNES)):
        rune(d.cel("ink",i),i)
    relics(d)
    words(d)
    travel(d)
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="lore-"))
    out.mkdir(exist_ok=True, parents=True)
    doc = atlas()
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
    zoom = 5
    assert len({image.crop((24*i,0,24*i+24,24)).tobytes() for i in range(cols)}) == len(LORE)
    raw = Image.new("RGBA",(192,96),INK)
    offset=0
    for row,n in enumerate((8,8,7,7)):
        raw.alpha_composite(image.crop((offset*24,0,(offset+n)*24,24)),(0,24*row))
        offset+=n
    raw.save(out / "proof-1.png")
    raw.resize((raw.width*zoom,raw.height*zoom),Image.Resampling.NEAREST).save(out / "proof-5.png")
    image.resize((image.width*zoom, image.height*zoom), Image.Resampling.NEAREST).save(out / file)
    total = publish(image, PUBLIC / "four-paths" / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
