"""Seventeen General projects, market stalls and trade icons in native pixels.

python -B tools/art/market.py [--ship | --check] [--proof PATH]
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
GENERAL = ("marginalNotes","twinLecterns","dustPreservation","keenEdge","openingStrike",
           "brokenGuard","finisherTiming","echoControl","wardWeaving","campRecovery",
           "lastBreath","emberResistance","venomResistance","salvageSorting",
           "cacheAppraisal","expeditionStores","villageTrade")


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


def stall(b,x,y):
    b.rect(ASH,x-5,y-8,x+6,y)
    b.line(BRASS,(x-5,y-7),(x-5,y))
    b.line(BRASS,(x+6,y-7),(x+6,y))
    b.line(GOLD,(x-6,y-1),(x+7,y-1),width=2)
    for i,c in enumerate((FIRE,RED,FIRE,RED,FIRE)):
        u=x-6+i*3
        b.rect(c,u,y-10,u+2,y-7)
        b.line(WHITE if i%2==0 else BLUSH,(u,y-10),(u+2,y-10))
    b.rect(GREEN,x-4,y-3,x-1,y-2)
    b.rect(LAVA,x+1,y-4,x+4,y-2)
    b.dot(WHITE,(x-3,y-3),(x+2,y-4))


def pack(b):
    b.poly(OAK,(2,5),(11,4),(14,7),(14,14),(4,14),(1,10))
    b.rect(RUST,2,7,12,13)
    b.line(BRASS,(3,6),(3,12),(11,12))
    b.rect(LIGHT,1,2,13,6)
    b.ellipse(BRASS,10,2,15,7)
    b.ellipse(OAK,11,3,14,6)
    b.dot(LIGHT,(12,4))
    b.line(WHITE,(2,2),(11,2))
    b.line(OAK,(5,2),(5,13),width=2)
    b.rect(GOLD,4,8,7,10)
    b.dot(WHITE,(5,8))


def coin(b,x,y):
    b.ellipse(BRASS,x-3,y-3,x+3,y+3)
    b.ellipse(GOLD,x-3,y-3,x+2,y+2)
    b.line(WHITE,(x-2,y),(x-2,y-1),(x,y-2))
    b.line(BRASS,(x,y+1),(x+1,y-1))


def traders():
    d=Drawing(16,16,count=4,pivot=(8,8),clip="traders",loop=False)
    b=d.cel("ink",0)
    b.poly(TIDE,(1,15),(3,5),(8,1),(14,6),(14,15))
    b.poly(INK,(4,8),(9,4),(12,7),(11,12),(6,12))
    b.line(ICE,(2,10),(4,5),(8,2),(13,6))
    b.line(WASH,(7,12),(13,10),(12,14),width=2)
    b.dot(FIRE,(7,8),(10,8))
    b.line(BRASS,(1,12),(6,14),(13,12))
    jewel(b,4,12,2,3,BRASS,GOLD,WHITE)
    b=d.cel("ink",1)
    for x,y in ((5,10),(10,11)):
        b.poly(BLUE,(x-4,y+2),(x-4,y-2),(x-1,y-5),(x-3,y-9),(x+3,y-9),
               (x+1,y-5),(x+4,y-2),(x+4,y+2),(x+2,y+3),(x-3,y+3))
        b.ellipse(EDGE,x-3,y-3,x+3,y+2)
        b.line(LILAC,(x-4,y-1),(x-1,y-4))
        b.line(LILAC,(x-2,y-8),(x+1,y-8))
        b.line(GOLD,(x-2,y-5),(x+2,y-5))
    jewel(b,10,10,2,3,WINE,RED,BLUSH)
    pack(d.cel("ink",2))
    b=d.cel("ink",3)
    for x,y in ((2,6),(6,3),(10,3),(14,6)):
        b.ellipse(BRASS,x-2,y-2,x+1,y+2)
        b.line(LIGHT,(x-1,y),(x,y-1),width=2)
        b.dot(WHITE,(x,y-2))
    b.poly(BRASS,(2,13),(6,8),(9,7),(14,12),(11,15),(7,13),(4,15))
    b.poly(GOLD,(3,12),(6,8),(9,8),(12,12),(11,14),(7,12),(4,14))
    spark(b,8,10,WHITE)
    return d


def subjects():
    d=Drawing(16,16,count=len(GENERAL),pivot=(8,8),clip="general-studies",loop=False)
    def cel(i):
        return d.cel("ink",i)

    b=cel(0)
    b.rect(BRASS,1,2,10,14)
    b.rect(LIGHT,2,2,10,13)
    b.line(WHITE,(2,2),(2,12))
    for y in (4,7,10):
        b.line(RUST,(3,y),(7,y))
    b.poly(WASH,(7,11),(10,3),(15,0),(14,6))
    b.line(GLASS,(6,12),(14,2))

    b=cel(1)
    for x,y in ((4,10),(11,12)):
        b.line(BRASS,(x,y-6),(x,14),width=2)
        b.line(GOLD,(x-2,14),(x+2,14))
        b.rect(BLOOD,x-3,y-8,x+3,y-4)
        b.line(WHITE,(x-3,y-8),(x,y-7),(x+3,y-8))
        b.line(GOLD,(x-3,y-3),(x+3,y-3))

    b=cel(2)
    b.poly(TIDE,(3,7),(6,5),(6,2),(10,2),(10,5),(13,7),(13,12),(10,14),(5,14),(2,12))
    b.ellipse(MAUVE,3,6,12,13)
    b.line(GOLD,(5,2),(11,2),width=2)
    b.line(SKY,(4,7),(3,10),(5,13))
    spark(b,8,10,PINK,2)
    spark(b,13,5,WHITE)

    b=cel(3)
    b.poly(STEEL,(1,12),(3,7),(15,0),(10,9),(6,13))
    b.line(SNOW,(2,9),(14,1),width=2)
    b.line(GLASS,(5,13),(10,8))
    b.line(BRASS,(1,7),(8,14),width=2)
    spark(b,11,9,LIGHT,2)

    b=cel(4)
    b.poly(RED,(1,11),(7,4),(13,2),(9,9),(4,13),(5,9))
    b.line(FIRE,(2,12),(8,6),(12,4),width=2)
    b.line(BLUSH,(1,8),(5,4))
    b.line(MAGMA,(6,14),(11,9))
    spark(b,11,4,WHITE,3)

    b=cel(5)
    b.poly(STEEL,(1,4),(7,1),(14,4),(13,10),(8,15),(2,10))
    b.poly(SLATE,(2,5),(7,2),(13,5),(12,9),(8,14),(3,10))
    b.line(SILVER,(2,5),(7,2),(12,5))
    b.line(SILVER,(3,10),(6,13))
    b.line(BLOOD,(10,1),(6,7),(9,8),(5,14),width=3)
    b.line(MAGMA,(10,1),(6,7),(9,8),(5,14))

    b=cel(6)
    b.ellipse(BRASS,1,2,14,15)
    b.ellipse(INK,2,3,13,14)
    b.line(RED,(7,4),(7,9),(10,10),width=2)
    b.dot(WHITE,(7,13),(3,9),(11,9))
    b.line(LIGHT,(4,3),(7,2),(11,3))
    b.line(GOLD,(6,1),(9,1),width=2)
    b.line(WHITE,(10,6),(7,9))
    b.dot(BLUSH,(7,9))

    b=cel(7)
    for x,c in ((7,BLUE),(4,LILAC),(1,GLASS)):
        b.line(c,(x,3),(x+5,8),(x,13),width=2)
    spark(b,13,8,IRIS)

    b=cel(8)
    b.poly(TIDE,(1,5),(7,1),(14,5),(13,11),(8,15),(2,11))
    b.line(ICE,(1,5),(7,1),(14,5))
    b.line(SKY,(1,5),(2,10),(8,14),(13,10),(14,5))
    b.line(WHITE,(3,6),(11,11),(10,5),(4,10),(3,6))

    b=cel(9)
    b.poly(RED,(1,14),(7,3),(14,14))
    b.line(MAGMA,(1,14),(7,4),(12,14),width=2)
    b.poly(ASH,(5,14),(8,9),(10,14))
    b.line(LIME,(10,4),(14,4),width=2)
    b.line(LIME,(12,2),(12,6),width=2)

    b=cel(10)
    b.poly(BLOOD,(1,7),(4,4),(8,7),(12,4),(15,7),(8,15))
    b.line(BLUSH,(3,7),(5,6),(8,8),width=2)
    b.line(WHITE,(1,10),(6,10),(8,6),(10,11),(12,9),(14,9))
    b.dot(PINK,(4,6),(12,6))

    for i,c,shade,light in ((11,MAGMA,COAL,FIRE),(12,IRIS,BLUE,PINK)):
        b=cel(i)
        b.line(STEEL,(1,4),(7,1),(14,4),(13,9),(8,14),(2,10),(1,4),width=2)
        b.line(SILVER,(1,4),(7,1),(13,4))
        if i==11:
            b.poly(shade,(5,10),(5,6),(7,8),(9,3),(11,9),(9,12))
            b.line(c,(6,9),(8,10),(9,6),width=2)
        else:
            b.poly(shade,(4,9),(8,3),(11,9),(8,12))
            b.line(c,(6,9),(8,5),(10,9),width=2)
        b.dot(light,(8,9))

    b=cel(13)
    b.poly(SLATE,(1,8),(5,5),(15,7),(13,14),(3,14))
    for x,y,c in ((3,2,GOLD),(9,4,STEEL),(12,1,BRASS)):
        b.line(c,(x,y),(x-1,y+5),(x+2,y+6),width=2)
        b.dot(SNOW,(x,y+1))
    b.line(STEEL,(2,9),(13,9))
    b.line(SILVER,(4,13),(11,13))

    b=cel(14)
    b.rect(RUST,1,5,13,13)
    b.line(BRASS,(2,5),(2,3),(12,3),(12,5),width=2)
    b.line(OAK,(4,4),(4,13),width=2)
    b.line(BRASS,(5,4),(5,13))
    b.line(GOLD,(1,8),(13,8))
    b.line(WHITE,(3,3),(10,3))
    coin(b,11,11)
    spark(b,13,3)
    pack(cel(15))
    stall(cel(16),7,14)
    return d


def market():
    d=Drawing(192,52,pivot=(96,46),clip="market")
    b=d.cel()
    b.rect("#181d2b",0,0,191,51)
    for x in range(0,193,11):
        y=7+(x*19)%16
        b.poly(EDGE,(x-7,37),(x,y),(x+8,37))
        b.line("#283145",(x,y),(x+7,35))
    b.rect(INK,0,37,191,51)
    for x in range(0,192,6):
        y=38+(x*19)%14
        b.line(EDGE,(x,y),(x+x%7,y))
    b.line(SLATE,(64,1),(82,6),(108,9),(129,7))
    for x,y in ((62,9),(70,17),(80,24),(84,9),(90,13)):
        b.dot(STEEL,(x,y))
    for x,y in ((76,5),(92,7),(109,9)):
        b.poly(BLUE,(x-3,y),(x+3,y+1),(x,y+8))
        b.line(MAUVE,(x-3,y),(x,y+7))
    for x in (94,104,181,187):
        y=8+x%10
        b.rect(OAK,x-3,y,x+2,43)
        b.line(BRASS,(x-2,y),(x-2,39))
        b.line(RUST,(x,y),(x,31))
        for v in (y+2,30):
            b.line(ASH,(x-3,v),(x+2,v),width=2)
            b.line(GOLD,(x-3,v),(x-1,v))
    b.rect(ASH,110,15,176,44)
    b.line(STEEL,(94,40),(89,47),(92,47))
    b.line(RUST,(94,37),(88,44),(85,44))
    b.rect("#341e31",112,17,173,42)
    for x in (111,174):
        b.line(BRASS,(x,18),(x,42),width=2)
        b.line(GOLD,(x+1,19),(x+1,31))
    b.rect(OAK,108,34,176,45)
    b.rect(ASH,109,38,176,44)
    for x in range(110,175,4):
        b.line(RUST,(x,37),(x,44))
        b.line(BRASS,(x,38),(x,39))
    b.rect(BRASS,106,33,178,36)
    b.line(LIGHT,(106,33),(178,33))
    for x in (111,128,157,174):
        b.dot(WHITE,(x,34))
        b.line(OAK,(x-1,39),(x-1,42))
        b.dot(BRASS,(x,40))
    b.poly(TIDE,(133,34),(151,34),(151,44),(142,48),(133,44))
    b.line(ICE,(133,34),(133,44),(142,48),(151,44),(151,34))
    jewel(b,142,40,4,5,TIDE,GOLD,WHITE)
    # Folded wool, vials and the hooded trader's scales.
    for i,c in enumerate((IRIS,ICE,LIGHT)):
        x=115+i
        y=31-3*i
        b.rect(SLATE,x,y,x+10,y+2)
        b.rect(c,x,y,x+9,y+1)
        b.dot(WHITE,(x,y))
    for x,c in ((159,ICE),(167,RED)):
        b.ellipse(WASH,x-3,26,x+3,32)
        b.ellipse(c,x-2,28,x+2,32)
        b.rect(SILVER,x-1,24,x+1,26)
        b.line(BRASS,(x-2,24),(x+2,24))
        b.dot(SNOW,(x-1,28),(x-2,29))
    b.poly(INK,(131,32),(134,22),(139,16),(143,17),(151,22),(155,32))
    b.poly(TIDE,(132,32),(135,23),(140,17),(143,18),(149,23),(154,32))
    b.poly(INK,(136,24),(141,19),(147,24),(145,29),(138,29))
    b.line(WASH,(132,31),(135,22),(140,17),(147,21))
    b.line(ICE,(135,29),(141,32),(151,28))
    b.line(SKY,(135,29),(133,31))
    b.line(SKY,(135,24),(140,19),(145,22))
    b.line(GREEN,(139,28),(143,28))
    b.line(TIDE,(138,29),(144,29))
    b.dot(FIRE,(139,25),(143,25))
    jewel(b,148,30,2,3,BRASS,GOLD,WHITE)
    b.line(BRASS,(128,24),(128,32))
    b.line(GOLD,(123,23),(134,25))
    for x,y in ((124,23),(132,25)):
        b.line(LIGHT,(x-2,y+4),(x,y),(x+2,y+4))
        b.line(BRASS,(x-2,y+4),(x+2,y+4),width=2)
    # Oxidized copper awning and its sleeve-shaped valance.
    b.poly(INK,(97,16),(110,4),(136,1),(161,2),(177,6),(186,16))
    for i in range(10):
        x=101+8*i
        u=113+6*i
        y=2+abs(5-i)
        shade,rim,edge=(COAL,RED,BLUSH) if i%2 else (RUST,GOLD,WHITE)
        b.poly(shade,(x,15),(u,y),(u+6,y),(x+7,15),(x+7,18),(x+4,20),(x,18))
        b.poly(rim,(x+1,15),(u,y),(u+4,y),(x+5,15),(x+4,18),(x+1,17))
        b.line(edge,(x+1,12),(u,y))
        b.line(edge,(x+1,16),(x+4,17))
    b.line(LIGHT,(108,7),(137,2),(160,3),(176,6))
    b.line(ASH,(99,15),(183,15))
    b.line(BRASS,(113,6),(137,2),(160,3),(177,6))
    for x,y in ((108,3),(118,3),(171,2),(184,10),(87,12),(100,7)):
        b.dot(GOLD,(x,y))
    for x,y in ((104,25),(180,23)):
        b.line(BRASS,(x,17),(x,y-3))
        b.ellipse(ASH,x-5,y-5,x+5,y+5)
        b.ellipse(RUST,x-4,y-4,x+4,y+4)
        b.rect(MAGMA,x-2,y-3,x+2,y+3)
        b.rect(FIRE,x-1,y-2,x+1,y+2)
        b.line(WHITE,(x,y-1),(x,y+1))
        b.line(GOLD,(x-3,y-3),(x+3,y-3))
        b.line(GOLD,(x-3,y+3),(x+3,y+3))
    for x,y in ((103,41),(99,45),(108,45),(176,43)):
        coin(b,x,y)
    for x,y in ((103,49),(137,49),(142,50),(168,47),(172,49),(106,37)):
        b.line(RUST,(x,y),(x+5,y))
        b.dot(BRASS,(x+1,y))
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="market-"))
    out.mkdir(exist_ok=True, parents=True)
    total = 0
    for doc in (subjects(), traders(), market()):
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
        zoom = 4 if name=="market" else 5
        image.resize((image.width*zoom, image.height*zoom), Image.Resampling.NEAREST).save(out / file)
        folder = "library" if name=="general-studies" else "village"
        total += publish(image, PUBLIC / folder / file, args)
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
