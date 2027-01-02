"""Nine Monster and twenty-four Class studies. Original 16 px Wet Pixels emblems.

python -B tools/art/field-studies.py [--ship | --check] [--proof PATH]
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

PUBLIC = ROOT / "apps/mobile/public/art/library"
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
TOPICS = (
    "rootAnatomy", "broodPatterns", "drakeScales", "lanternLore", "basaltHearts",
    "iceTracks", "tidalSigns", "veilSight", "firstBark",
    "bleedingEdge", "shieldDiscipline", "temperedStance", "breakerRhythm", "riposte", "battleScars",
    "emberMemory", "mirrorFacets", "chargedStaff", "frostRunes", "wardRenewal", "twinCinders",
    "venomReserves", "forkedFlight", "deadeyeFocus", "trailSigns", "nockSpeed", "quarryMark",
    "stoneBreathing", "dawnReach", "galeSteps", "quietGuard", "hollowResonance", "rhythmOfRenewal",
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


def leaf(b,x,y,side):
    b.poly(GREEN,(x,y),(x+side,y-3),(x+5*side,y-4),(x+4*side,y))
    b.line(LIME,(x,y),(x+4*side,y-3))
    b.dot(MINT,(x+3*side,y-2))


def heart(b,edge,body,shine):
    b.poly(edge,(1,5),(3,2),(6,2),(8,4),(10,2),(13,2),(15,5),(14,9),(8,15),(2,9))
    b.poly(body,(2,5),(3,3),(6,3),(8,5),(10,3),(13,3),(14,5),(13,8),(8,13),(3,8))
    b.line(shine,(3,6),(4,4),(6,4),width=2)
    b.dot(WHITE,(4,4),(12,4))


def beasts(b,k):
    if k==0:  # Root anatomy
        for x,y in ((1,9),(2,13),(6,14),(11,14),(14,11)):
            b.line(OAK,(7,5),((7+x)//2,y-3),(x,y),width=3)
            b.line(GOLD,(7,5),((7+x)//2,y-3),(x,y))
        b.line(BRASS,(8,9),(8,5),(6,2),width=3)
        leaf(b,7,5,-1)
        leaf(b,8,5,1)
        b.line(WHITE,(7,6),(7,8))
        b.dot(GOLD,(10,1),(3,8),(4,14))
    if k==1:  # Spindle and egg cluster
        for u,v in ((1,2),(7,1),(14,1),(14,8),(13,14),(3,14),(1,9)):
            b.line(STEEL,(7,8),(u,v))
        b.line(SILVER,(2,5),(7,3),(11,4),(13,7),(11,12),(5,12),(2,9),(2,5))
        for x,y in ((4,10),(10,9),(7,6)):
            b.ellipse(BLUE,x-3,y-3,x+3,y+3)
            b.ellipse(LILAC,x-2,y-2,x+2,y+2)
            b.line(PINK,(x-1,y),(x-1,y-2))
            b.dot(GLASS,(x,y-2))
    if k==2:  # Overlapping drake scales
        for x,y in ((8,11),(4,7),(11,7),(8,3)):
            b.poly(OAK,(x-4,y),(x-3,y-2),(x+3,y-2),(x+4,y),(x,y+5))
            b.poly(RED,(x-3,y),(x-2,y-1),(x+3,y-1),(x,y+4))
            b.line(FLAME,(x-3,y),(x,y+3),(x+3,y))
            b.line(LIGHT,(x-2,y),(x,y+2))
            b.dot(WHITE,(x-2,y))
    if k==3:  # Will-o'-wisp in a brass cage
        b.ellipse(BRASS,5,0,10,5)
        b.ellipse(INK,6,1,9,4)
        b.rect(OAK,3,4,12,14)
        b.rect(TIDE,4,5,11,12)
        b.line(GOLD,(2,5),(5,3),(10,3),(13,5))
        b.line(LIGHT,(3,13),(12,13))
        b.poly(ICE,(5,10),(8,5),(8,8),(10,7),(10,10),(8,12),(6,12))
        b.line(GLASS,(7,9),(7,11))
        spark(b,13,8)
    if k==4:
        heart(b,SLATE,EDGE,STEEL)
        b.line(FLAME,(9,3),(7,7),(10,8),(6,12),width=2)
        b.line(GOLD,(8,5),(7,7),(10,8),(6,12))
        b.line(FLAME,(2,7),(5,8),(7,7))
        b.line(FLAME,(10,8),(13,6),(14,7))
        b.dot(WHITE,(7,7),(9,9))
    if k==5:
        for x,y in ((3,6),(6,3),(10,3),(13,6)):
            b.ellipse(SEA,x-2,y-2,x+1,y+2)
            b.line(ICE,(x-1,y),(x,y-1),width=2)
            b.dot(GLASS,(x,y-2))
        b.poly(TIDE,(2,13),(5,8),(9,7),(13,12),(11,15),(7,13),(4,15))
        b.poly(ICE,(3,12),(6,8),(9,8),(12,12),(11,14),(7,12),(4,14))
        b.line(GLASS,(5,11),(7,9),(9,10))
    if k==6:
        b.poly(TIDE,(1,13),(4,11),(6,5),(9,2),(13,2),(15,6),(13,9),(11,6),(9,8),(13,13))
        b.line(SEA,(1,12),(4,10),(7,5),(11,3),(13,4),width=2)
        b.line(ICE,(1,11),(4,9),(6,5),(10,2),(13,2),(15,5),(13,7))
        b.line(GLASS,(2,10),(6,4),(9,2))
        b.line(WASH,(1,14),(6,13),(11,14),(14,13))
        spark(b,3,3)
        b.dot(ICE,(9,10),(13,10),(10,8))
    if k==7:
        b.poly(BLUE,(0,8),(5,3),(10,3),(15,8),(10,12),(5,12))
        b.line(LILAC,(0,8),(6,3),(10,3),(15,8),(10,12),(5,12),(0,8))
        b.ellipse(PINK,4,5,11,11)
        b.poly(INK,(6,8),(8,4),(9,8),(8,11))
        b.line(GLASS,(4,7),(6,5))
        b.line(GOLD,(7,1),(8,2),(9,1))
        b.dot(LIGHT,(8,14),(3,3),(12,3))
    if k==8:
        b.poly(OAK,(2,3),(11,1),(14,6),(11,14),(3,13))
        for x in (4,8,11):
            b.line(BRASS,(x,3),(x-1,7),(x+1,10),(x,13),width=2)
            b.line(GOLD,(x,4),(x-1,7))
        b.line(MINT,(5,8),(8,5),(10,8),(8,11),(5,8))
        leaf(b,9,5,1)
        b.dot(GLASS,(8,8))
        b.line(OAK,(4,4),(3,12))

def blade(b,reverse=False):
    def p(x,y):
        return (15-x if reverse else x,y)
    b.line(OAK,p(2,13),p(6,9),width=3)
    b.line(BRASS,p(2,13),p(6,9))
    b.poly(STEEL,p(4,8),p(11,1),p(14,1),p(14,4),p(7,11))
    b.poly(SILVER,p(5,8),p(11,2),p(14,1),p(6,10))
    b.line(GLASS,p(5,8),p(12,1))
    b.line(GOLD,p(2,7),p(8,13),width=2)
    b.line(LIGHT,p(3,7),p(8,12))
    b.dot(WHITE,p(2,13),p(5,10))


def shield(b,edge,base,rim):
    b.poly(edge,(1,3),(8,1),(14,3),(13,10),(8,15),(2,10))
    b.poly(base,(2,4),(8,2),(13,4),(12,9),(8,13),(3,9))
    b.line(rim,(2,4),(8,2),(13,4))
    b.line(edge,(3,6),(8,4),(12,6))
    b.line(rim,(3,9),(8,13))


def warrior(b,k):
    if k==0:
        blade(b)
        for x,y in ((10,11),(13,8)):
            b.line(RED,(x,y),(x,y+3),width=2)
            b.dot(BLUSH,(x,y+3))
        b.line(RED,(8,10),(12,6))
    if k==1:
        shield(b,GOLD,BLOOD,WHITE)
        jewel(b,8,8,4,5,BRASS,GOLD,LIGHT)
    if k==2:
        b.poly(STEEL,(1,3),(4,1),(7,4),(11,1),(14,3),(12,8),(13,14),(3,14),(4,8))
        b.poly(SLATE,(4,3),(7,5),(11,4),(10,8),(8,10),(5,8))
        b.line(GLASS,(2,3),(5,7),(8,8),(12,5))
        b.line(GOLD,(4,10),(8,12),(12,10))
        for x in (2,12):
            b.line(BRASS,(x,3),(x,6),width=3)
            b.line(LIGHT,(x,2),(x,4))
        b.line(SLATE,(4,13),(11,13))
        b.dot(WHITE,(8,12),(5,5))
    if k==3:
        b.line(BRASS,(2,14),(11,5),width=3)
        b.line(LIGHT,(2,14),(11,5))
        b.poly(SLATE,(4,2),(10,1),(15,6),(14,12),(9,9))
        b.line(SILVER,(4,2),(10,1),(15,6),(14,12))
        b.line(WHITE,(6,3),(13,10),width=2)
        b.dot(RED,(11,4),(12,5))
        b.line(RED,(3,4),(2,8),(4,10))
        b.line(RED,(7,12),(10,14),(13,13))
        spark(b,8,6)
    if k==4:
        blade(b,True)
        blade(b)
        spark(b,8,7,LIGHT,3)
    if k==5:
        heart(b,BLOOD,RED,BLUSH)
        for x,y in ((4,10),(7,11),(11,10)):
            b.line(WINE,(x,y),(x+2,y-6),width=2)
            b.line(WHITE,(x,y),(x+2,y-6))


def fire(b,x,y):
    b.poly(BLOOD,(x-4,y),(x-3,y-6),(x-1,y-4),(x,y-9),(x+3,y-4),(x+4,y-6),
           (x+4,y),(x,y+2))
    b.poly(FLAME,(x-3,y),(x-2,y-4),(x,y-3),(x+1,y-6),(x+3,y),(x,y+2))
    b.line(LIGHT,(x,y-2),(x,y+1),width=2)
    b.dot(WHITE,(x,y))


def mage(b,k):
    if k==0:
        b.rect(OAK,1,7,14,14)
        b.rect(LILAC,2,8,13,13)
        b.line(GOLD,(7,7),(7,14))
        b.line(PINK,(2,8),(6,9))
        b.line(BLUE,(2,11),(5,12))
        b.line(BLUE,(10,12),(13,11))
        b.line(PINK,(9,9),(13,8))
        fire(b,8,9)
    if k==1:
        jewel(b,8,8,6,7,BLUE,LILAC,PINK)
        b.line(ICE,(5,6),(9,11),(11,8))
        b.line(PINK,(8,2),(11,7),(8,9))
        spark(b,3,3,ICE)
        spark(b,12,4,LIGHT)
        spark(b,3,12,PINK)
    if k==2:
        b.line(BRASS,(2,14),(11,5),width=3)
        b.line(LIGHT,(2,14),(11,5))
        b.line(PINK,(5,6),(7,9),(11,11))
        jewel(b,10,5,4,5,BLUE,LILAC,PINK)
        b.line(ICE,(2,2),(4,3),(2,5),(4,6))
        b.line(ICE,(13,10),(11,13),(14,13),(13,15))
        spark(b,10,5,PINK)
    if k==3:
        b.poly(TIDE,(1,3),(7,0),(13,3),(13,12),(7,15),(2,12))
        b.line(ICE,(7,2),(7,13),width=2)
        b.line(ICE,(3,4),(7,8),(12,4))
        b.line(ICE,(3,12),(7,8),(12,12))
        b.line(ICE,(3,8),(7,4),(11,8),(7,12),(3,8))
        b.line(GLASS,(7,3),(7,12))
        spark(b,7,8,GLASS)
        b.dot(GLASS,(3,4),(12,4),(12,12),(3,12))
    if k==4:
        shield(b,LILAC,BLUE,PINK)
        b.line(ICE,(5,7),(8,5),(11,7),(10,10),(6,10),(5,9))
        b.line(GLASS,(4,11),(5,8),(7,10))
        spark(b,13,3,ICE,2)
    if k==5:
        fire(b,4,12)
        fire(b,11,9)
        b.line(LILAC,(10,13),(14,12))
        b.line(PINK,(1,5),(4,3))
        b.dot(WHITE,(6,3),(12,13))


def arrow(b,x,y):
    b.line(BRASS,(x-9,y+9),(x-2,y+2),width=2)
    b.line(LIGHT,(x-9,y+9),(x-2,y+2))
    b.poly(SILVER,(x-5,y+1),(x,y),(x-1,y+5))
    b.line(GLASS,(x-4,y+1),(x,y))
    b.line(GREEN,(x-9,y+7),(x-9,y+9),(x-7,y+9),width=2)
    b.dot(LIME,(x-9,y+7),(x-7,y+9))


def ranger(b,k):
    if k==0:
        b.rect(BRASS,5,1,10,3)
        b.line(LIGHT,(6,2),(9,2))
        b.poly(STEEL,(5,4),(10,4),(10,6),(14,10),(12,14),(3,14),(1,10),(5,6))
        b.poly(GREEN,(4,8),(11,8),(13,10),(11,13),(4,13),(2,10))
        b.line(LIME,(4,8),(9,9),(11,8))
        b.line(GLASS,(3,10),(5,7),(6,7))
        b.dot(MINT,(6,11),(10,10),(9,12))
        spark(b,13,5,LIME)
    if k==1:
        arrow(b,10,1)
        arrow(b,14,5)
    if k==2:
        for i,col in enumerate((GOLD,INK,RED,INK,WHITE)):
            b.ellipse(col,2+i,2+i,13-i,13-i)
        for x,y,u,v in ((7,0,7,4),(7,11,7,15),(0,7,4,7),(11,7,15,7)):
            b.line(LIME,(x,y),(u,v))
    if k==3:
        b.line(RUST,(7,2),(7,14),width=3)
        b.line(BRASS,(6,1),(6,14))
        b.poly(BRASS,(2,3),(11,3),(14,5),(11,7),(2,7))
        b.poly(RUST,(1,10),(4,8),(13,8),(13,12),(4,12))
        b.line(LIGHT,(2,3),(11,3),(14,5))
        b.line(GOLD,(1,10),(4,8),(13,8))
        b.line(MINT,(5,5),(10,5))
        b.line(LIME,(5,10),(8,10))
        b.dot(WHITE,(12,5),(3,10))
    if k==4:
        b.line(GREEN,(1,2),(6,2),(13,9),(13,14),width=3)
        b.line(LIME,(1,2),(6,2),(13,9),(13,14))
        b.line(SILVER,(1,2),(3,12),(13,14))
        arrow(b,14,1)
        b.line(ICE,(1,7),(4,5))
        b.line(LIME,(7,2),(13,8))
        b.dot(MINT,(3,1),(14,10),(10,4))
        b.line(ICE,(8,13),(10,11))
    if k==5:
        b.poly(GREEN,(2,11),(7,1),(11,7),(14,11),(11,15),(4,15))
        b.poly(LIME,(3,10),(7,3),(12,11),(10,13),(5,13))
        b.line(INK,(5,10),(7,8),(10,10),(7,12),(5,10))
        b.dot(GLASS,(7,10),(7,5),(3,11))
        b.line(LIGHT,(1,4),(3,4),(3,2))
        b.line(LIGHT,(12,2),(12,4),(14,4))


def monk(b,k):
    if k==0:
        for x,y,w in ((8,13,7),(7,9,5),(8,5,4)):
            b.ellipse(SLATE,x-w,y-2,x+w,y+2)
            b.ellipse(STEEL,x-w+1,y-2,x+w-1,y+1)
            b.line(SILVER,(x-w+2,y-1),(x,y-2),(x+2,y-1))
        b.line(LIGHT,(1,6),(3,4),(2,1))
        b.line(GOLD,(13,8),(15,5),(14,2))
    if k==1:
        for x,y in ((1,9),(2,3),(7,1),(13,3),(15,9)):
            b.line(GOLD,(8,8),(x,y))
        b.ellipse(RED,3,3,12,12)
        b.ellipse(LIGHT,4,4,11,11)
        b.ellipse(WHITE,5,5,10,10)
        b.line(FLAME,(1,10),(14,10),width=2)
        b.line(ICE,(3,12),(11,12))
        b.line(GOLD,(5,14),(9,14))
    if k==2:
        b.poly(BRASS,(8,1),(14,1),(12,10),(8,14),(1,14),(1,11),(6,9))
        b.line(LIGHT,(8,2),(14,2),width=2)
        b.line(GOLD,(1,12),(6,10),(10,5))
        b.line(WHITE,(2,14),(8,14),(12,10))
        b.line(ICE,(1,4),(5,4),(8,7),(11,7))
        b.line(WASH,(1,7),(5,7),(8,9))
        b.dot(GLASS,(10,7),(4,4))
    if k==3:
        shield(b,SEA,TIDE,ICE)
        b.line(GOLD,(4,7),(6,10),(10,10),(12,7))
        b.poly(LIGHT,(6,7),(8,4),(10,7),(8,10))
        b.dot(WHITE,(8,6))
        b.line(SEA,(5,11),(8,12),(11,11))
    if k==4:
        for x,y,w in ((7,10,7),(8,7,5),(7,4,3)):
            b.ellipse(WASH,x-w,y-2,x+w,y+2)
            b.ellipse(INK,x-w+1,y-1,x+w-1,y+1)
            b.line(ICE,(x-w+1,y+1),(x-1,y+2),(x+2,y+2))
        spark(b,8,5,LIGHT,2)
        b.dot(GOLD,(2,5),(12,1),(12,13))
    if k==5:
        heart(b,TIDE,GREEN,LIME)
        b.line(WHITE,(1,8),(5,8),(7,5),(9,11),(11,8),(14,8))
        b.line(LIME,(9,13),(12,10))
        b.line(MINT,(1,8),(5,8))
        b.dot(GLASS,(7,5),(9,11))

def studies():
    d=Drawing(16,16,count=len(TOPICS),clip="field-studies",pivot=(8,8),loop=False)
    i=0
    for painter in (beasts,warrior,mage,ranger,monk):
        for k in range(9 if painter==beasts else 6):
            painter(d.cel("ink",i),k)
            i+=1
    assert i==len(TOPICS)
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="field-studies-"))
    out.mkdir(exist_ok=True, parents=True)
    doc = studies()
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
    sheet = Image.new("RGBA", (18*9, 18*5), INK)
    for i, topic in enumerate(TOPICS):
        tile = doc.flatten(i)
        x = i if i<9 else (i-9)%6
        y = 0 if i<9 else (i-9)//6+1
        assert tile.getbbox(), topic
        sheet.alpha_composite(tile, (18*x+1, 18*y+1))
    sheet.resize((sheet.width*6, sheet.height*6), Image.Resampling.NEAREST).save(out / file)
    sheet.save(out / "proof.png")
    total = publish(image, PUBLIC / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
