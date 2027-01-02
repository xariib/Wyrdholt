"""Wet Pixels. The village's upper district, Wyrdholt on the weir.

python -B tools/art/wharf.py [--ship | --check] [--proof PATH]
"""
import argparse
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/village"
INK, SLATE, BLUE, GREY = "#141622", "#333040", "#486073", "#95adb1"
COAL, LOG, OAK, LEAF = "#382230", "#623731", "#b16141", "#ffa35a"
BEAM, GOLD, CREAM = "#d58e50", "#ffcb68", "#fff3b8"
PINE, MOSS, LIME, WAX = "#183739", "#37694e", "#8daa54", "#c5e475"
TEAL, SEA, SKY, MINT = "#175566", "#329491", "#72ddb6", "#d0ffce"
SCARLET, RED, HEAT = "#8b302f", "#e3482f", "#ff7d32"
INDIGO, PURPLE, LILAC = "#452f61", "#795497", "#c49ae3"


def district():
    d = Drawing(148, 88, clip="district", pivot=(74, 84))
    b = d.cel()
    b.rect("#2e4a3e", 0, 0, 147, 87)
    for y, col in ((0,"#2b536e"), (4,"#418291"), (7,"#76a3a0"),
                   (10,"#e8c783"), (12,"#f1ae70"), (16,"#bc6d55")):
        b.rect(col, 0, y, 147, 32)
    b.ellipse(CREAM, 68, 3, 80, 15)
    for x, y in ((12, 4), (32, 3), (61, 8), (92, 3), (115, 6), (135, 9)):
        b.line("#e19e7f", (x-8, y+1), (x+2, y+1))
        b.line("#ffdc99", (x-2, y), (x+7, y))
    for sign in (-1, 1):
        def q(x,y):
            return (74+sign*x,y)
        b.poly("#8e5761", q(0,22), q(22,4), q(43,15), q(53,5), q(75,9), q(75,33), q(6,33))
        b.poly("#563e59", q(22,4), q(43,15), q(18,19))
        b.line("#f9bb82", q(9,15), q(22,4), q(20,9), q(26,7))
        b.poly("#3d4357", q(0,24), q(17,19), q(32,9), q(49,16), q(72,7), q(75,9), q(75,34), q(0,34))
        b.poly("#263946", q(0,25), q(25,21), q(42,19), q(56,15), q(78,9), q(75,42), q(0,29))
        for i in range(24):
            x = i*3+4
            y = 25 - i//2
            b.poly("#263946", q(x-2,y+2), q(x,y-2-i%4), q(x+3,y+1))
        b.poly("#516141", q(63,29), q(31,27), q(3,29), q(4,38), q(32,42), q(47,50), q(73,43))
    # Fork of the brook, bridge and pale stone path.
    b.poly(TEAL, (73,23), (76,23), (79,40), (136,46), (155,51), (120,54), (20,48),
           (-4,62), (-8,49), (25,42), (71,40))
    b.line(SEA, (74,24), (74,39), (73,43), (18,44), (1,54))
    b.line(SKY, (75,26), (75,39), (73,41))
    for x in range(10,140,11):
        b.line(SEA, (x,46+x%3), (x+8,46+x%3))
        b.line("#499fa0", (x,45+x%4), (x+4,45+x%4))
        b.dot(SKY, (x+2,46+x%3),(x,45+x%4))
    for y in range(32,40,2):
        b.line("#377d89", (70,y), (77,y))
        b.line("#72e1ce", (73,y), (74,y))
    b.dot(MINT, (73,28),(75,30),(72,32),(74,35),(73,37))
    for x, y in ((6,67), (32,62), (68,72), (105,64), (141,67)):
        b.ellipse("#496044", x-25, y-12, x+25, y+25)
    for x, y, x1, y1 in ((46,36,74,40),(104,36,74,40),(74,40,74,92),(5,85,144,85),
                         (74,55,49,68),(74,55,98,68),(49,68,31,84),(98,68,119,84)):
        b.line("#786047", (x,y), (x1,y1), width=7)
        b.line("#a37f51", (x,y), (x1,y1), width=4)
    for x in (67, 80):
        b.rect(INK,x,39,x+1,51)
        b.dot(GOLD,(x,39),(x,50))
    for y in range(40,52,2):
        b.rect(LOG,69,y,79,y+1)
        b.line(BEAM,(70,y),(77,y))
    for x in range(0,148,5):
        b.line("#594833",(x,82+(x//3)%4),(x+2,82+(x//3)%4))
        b.dot("#d09a59",(x+1,83+(x//3)%4))
    for x,y in ((16,52),(22,49),(39,53),(41,56),(62,58),(72,54),(84,57),(105,59),(119,53),(127,56)):
        b.line("#bc9762",(x,y),(x+3,y))
        b.line("#5a5038",(x+1,y+1),(x+4,y+1))
    for x,y in ((45,45),(34,31),(104,45),(113,35),(48,60),(97,60)):
        b.line(INK,(x,y+1),(x,y-8),width=2)
        b.rect(COAL,x-2,y-9,x+2,y-5)
        b.rect(HEAT,x-1,y-8,x+1,y-6)
        b.line(GOLD,(x,y-8),(x,y-6))
        b.dot(CREAM,(x,y-7))
    for x,y in ((1,37),(12,42),(20,37),(28,31),(117,34),(127,39),(141,34),(147,42),
                (3,52),(148,53),(51,63),(99,64),(9,76),(142,76)):
        b.line(INK,(x,y-12),(x,y+3),width=2)
        for t in (4,8,12,16,20):
            h=t//3
            b.poly(INK,(x-h-2,y-t+2),(x,y-t-9),(x+h+2,y-t+2))
            b.poly(PINE,(x-h-1,y-t),(x,y-t-7),(x+h+1,y-t))
            b.line(MOSS,(x-h-1,y-t),(x-1,y-t-5))
            b.dot(LIME,(x-h,y-t-1),(x-1,y-t-4))
    for x,y in ((7,41),(137,42),(5,82),(15,76),(138,77),(47,71),(101,72),(59,55),(85,55)):
        b.ellipse(PINE,x-6,y-3,x+5,y+2)
        b.ellipse(MOSS,x-5,y-4,x+4,y)
        b.ellipse(LIME,x-2,y-5,x+2,y-3)
        b.dot(WAX,(x-1,y-5),(x+1,y-4))
        b.dot(LEAF,(x-3,y-1),(x+2,y+1))
    for x in range(1,148,4):
        y=51+(x*43%17)
        col=("#496044", "#739058", "#526d4a")[x%3]
        b.line(col,(x-1,y),(x+1,y),(x+2,y-1))
        b.dot(PINE,(x,y+1))
        if x%5==1:
            b.dot(LIME,(x+2,y-1))
    return d


def foundation(b, l, r):
    b.ellipse("#142524", l-3, 35, r+4, 40)
    b.rect(INK, l, 34, r, 38)
    b.rect(SLATE, l+1, 34, r-1, 37)
    for x in range(l+1,r-2,5):
        b.rect(BLUE, x, 35, x+3, 36)
        b.line(GREY,(x+1,35),(x+2,35))
        b.dot(INK,(x+4,37))


def lintel(b,x,y):
    b.rect(INK, x-1,y-1,x+1,37)
    b.line(OAK,(x,y),(x,34))
    for h in (y+2,34):
        b.line(BEAM,(x-1,h),(x+1,h))
        b.dot(LEAF,(x-1,h))


def eaves(b, level, x, y, w, h, tile, shine):
    ridge = (x,y-h)
    l, r = x-w, x+w
    b.poly(INK,(l-2,y+1),ridge,(r+2,y+1))
    b.poly(tile,(l,y-1),(x,y-h+1),(r,y-1))
    for i in range(3,h,3):
        b.line(LOG,(x-i*w//h,y-h+i),(x+i*w//h,y-h+i))
        b.line(shine,(x+1-i*w//h,y-h+i+1),(x+1,y-h+i+1))
    b.line(INK,(l-2,y-2),(l-1,y),(x,y-h-2),(r+2,y),(r+3,y-2),width=2)
    b.line(BEAM if level<4 else GOLD,(l-2,y-2),(l-1,y-1),(x,y-h-1),(r+2,y-1),(r+3,y-2))
    if level>=3:
        for s in (-1,1):
            b.line(INK,(x,y-h-1),(x+4*s,y-h-4),(x+4*s,y-h-6),width=2)
            b.line(GOLD,(x,y-h-2),(x+4*s,y-h-4),(x+4*s,y-h-5))
            b.dot(CREAM,(x+4*s,y-h-6))
    if level>=5:
        b.poly(INK,(x-3,y-h),(x,y-h-6),(x+3,y-h),(x,y-h+4))
        b.poly(SKY,(x-2,y-h),(x,y-h-4),(x+2,y-h),(x,y-h+3))
        b.line(MINT,(x,y-h-3),(x,y-h+1))


def window(b,x,y):
    b.rect(INK,x-3,y-4,x+3,y+4)
    for i in (-2,1):
        b.rect(HEAT,x+i,y-3,x+i+1,y+3)
        b.rect(GOLD,x+i,y,x+i+1,y+3)
        b.dot(CREAM,(x+i,y+2))
    b.line(LOG,(x-3,y-1),(x+3,y-1))
    b.line(BEAM,(x-3,y+4),(x+4,y+4))


def standard(b,x,y,shade,tone):
    b.line(INK,(x,y),(x,37),width=2)
    b.line(BEAM,(x,y),(x,35))
    b.ellipse(GOLD,x-1,y-1,x+1,y+1)
    b.poly(INK,(x+1,y+2),(x+6,y+1),(x+6,y+13),(x+3,y+11),(x+1,y+12))
    b.poly(shade,(x+1,y+3),(x+5,y+2),(x+5,y+11),(x+3,y+9),(x+1,y+11))
    b.line(tone,(x+1,y+5),(x+4,y+4))
    b.line(tone,(x+1,y+6),(x+4,y+5))


def hearth(b,level):
    foundation(b,8,39)
    if level>=2:
        b.rect(INK,29,12,37,35)
        for y in range(12,29,3):
            b.rect(SLATE,30,y,36,y+1)
            b.line(BLUE,(30,y),(33,y))
            b.dot(GREY,(30,y))
        b.rect(INK,27,10,39,13)
        b.rect(BLUE,28,10,38,11)
        b.line(HEAT,(30,10),(36,10))
        for i in range(level-1):
            b.dot(GOLD,(32+(i*3)%5,8-i*2))
    y = 25-level
    b.rect(COAL,10,y,38,34)
    for x in (10,23,37):
        lintel(b,x,y)
    if level:
        eaves(b,level,19,y,14,7+level,SCARLET,RED)
        if level>=3:
            window(b,16,27)
    else:
        b.line(INK,(8,y),(18,y-5),(38,y),width=3)
        b.line(BEAM,(8,y-1),(18,y-6),(38,y-1))
        b.rect(INK,7,y-1,40,y+1)
        b.line(OAK,(8,y),(39,y))
        b.dot(GOLD,(17,y-5),(15,y-4))
    b.ellipse(INK,25,23,38,35)
    b.rect(INK,25,29,38,35)
    b.ellipse(OAK,26,24,37,35)
    b.ellipse(COAL,27,25,36,36)
    b.poly(RED,(28,34),(27,29),(30,31),(32,26),(33,30),(36,28),(35,34))
    b.poly(GOLD,(28,34),(31,29),(32,32),(35,30),(34,34))
    b.line(CREAM,(30,33),(34,33))
    b.line(HEAT,(27,35),(37,35))
    b.poly(INK,(7,29),(23,29),(19,34),(19,36),(21,38),(11,38),(13,35))
    b.poly(BLUE,(9,30),(21,30),(17,34),(17,36),(19,37),(13,37),(15,34))
    b.line(GREY,(8,30),(21,30))
    if level>=4:
        standard(b,40,19,SCARLET,GOLD)
    if level==5:
        window(b,33,17)


def booth(b,level):
    y=24-level
    foundation(b,7,40)
    b.rect(COAL,9,y-1,39,34)
    for x in (9,17,31,39):
        lintel(b,x,y)
    if level>=2:
        eaves(b,level,24,y-3,12,5+level,MOSS,LIME)
    if level:
        for i in range(9):
            x=6+4*i
            a, z = (CREAM,BEAM) if i%2 else (SKY,SEA)
            b.poly(INK,(x+4,y-5),(x+7,y-5),(x+4,y+4),(x,y+5),(x-1,y+3))
            b.poly(z,(x+4,y-4),(x+6,y-4),(x+3,y+3),(x,y+3))
            b.line(a,(x+4,y-4),(x,y+2),width=2)
        b.line(INK,(9,y-5),(45,y-5))
        b.line(GOLD,(10,y-5),(43,y-5))
    else:
        b.rect(INK,7,y-1,40,y+1)
        b.line(BEAM,(7,y),(39,y))
        for x in (8,39):
            b.rect(INK,x-1,y-5,x+1,y+3)
            b.line(OAK,(x,y-4),(x,y+2))
            b.dot(GOLD,(x,y-4))
        b.line(LOG,(8,y-4),(24,y-2),(39,y-4))
        for x in (13,22,32):
            b.poly(SKY,(x-1,y-3),(x+1,y-3),(x,y-1))
    b.rect(INK,7,30,40,36)
    b.rect(OAK,8,30,39,35)
    for x in range(9,38,5):
        b.line(LOG,(x,31),(x,35))
    b.line(BEAM,(8,31),(39,31))
    for i in range(1+level):
        x=10+i*5
        col=(HEAT,GOLD,LIME,SKY,LILAC,RED)[i]
        b.ellipse(INK,x-2,27-i%3,x+2,31)
        b.ellipse(col,x-1,28-i%3,x+1,30)
        b.dot(CREAM,(x,28-i%3))
    if level>=3:
        for x in (8,39):
            b.rect(INK,x-2,y+3,x+2,y+9)
            b.rect(GOLD,x-1,y+4,x+1,y+7)
            b.dot(CREAM,(x,y+6))
    if level>=4:
        standard(b,2,14,TEAL,GOLD)
    if level>=5:
        standard(b,40,12,TEAL,GOLD)


def tavern(b,level):
    foundation(b,9,38)
    y = 26-2*level
    b.rect(INK,9,y,38,35)
    b.rect(LOG,11,y+1,37,34)
    for i in range(y+1,35,3):
        b.line(OAK,(12,i),(36,i))
    for x in (11,20,28,36):
        lintel(b,x,y)
    if level>=3:
        for x in (16,24,32):
            window(b,x,21)
        b.rect(INK,8,24,39,25)
        b.line(BEAM,(9,24),(38,24))
    if level:
        eaves(b, level,23,y,17,7,LOG,OAK)
    else:
        b.rect(INK,7,y-1,40,y+1)
        b.line(OAK,(8,y),(39,y))
        b.line(INK,(9,y-2),(17,y-6),(26,y-6),(38,y-1),width=2)
        b.line(BEAM,(9,y-3),(17,y-7),(26,y-7),(38,y-2))
        b.line(LOG,(19,y-2),(19,y-6))
        b.dot(GOLD,(10,y-2),(14,y-4),(29,y-5),(34,y-3))
    window(b,15,30)
    if level>=2:
        window(b,32,30)
    b.ellipse(INK,20,26,28,34)
    b.rect(INK,20,30,28,37)
    b.rect(BEAM,22,30,26,36)
    b.line(LOG,(24,30),(24,36))
    b.dot(GOLD,(25,33))
    b.line(INK,(36,24),(44,24),(44,26))
    b.rect(INK,38,26,46,34)
    b.rect(BEAM,39,27,45,33)
    b.ellipse(INK,42,28,45,31)
    b.rect(LOG,40,28,43,32)
    b.line(CREAM,(40,28),(43,28))
    if level>=4:
        standard(b,2,17,SCARLET,CREAM)
    if level>=5:
        b.ellipse(INK,5,30,12,38)
        b.rect(OAK,7,31,10,37)
        for h in (32,36):
            b.line(GREY,(6,h),(11,h))


def observatory(b,level):
    foundation(b,12,35)
    y=27-level*2
    b.rect(INK,13,y,34,36)
    b.rect(SLATE,15,y,32,35)
    for i in range(y,35,3):
        b.line(BLUE,(16,i),(31,i))
    if not level:
        b.line(INK,(14,30),(14,17),width=2)
        b.line(OAK,(14,28),(14,18))
        b.line(BEAM,(14,18),(22,18))
        b.poly(TEAL,(15,19),(21,19),(21,25),(18,23),(15,25))
        b.line(SKY,(16,19),(19,19),(19,22))
        b.ellipse(INK,24,20,30,26)
        b.ellipse(BLUE,25,21,29,25)
        b.line(SKY,(26,22),(28,22))
        b.line(BEAM,(24,26),(30,26))
    if level:
        b.ellipse(INK,13,y-10,34,y+10)
        b.ellipse(TEAL,14,y-9,33,y+9)
        b.ellipse(SEA,17,y-9,28,y+9)
        b.ellipse(TEAL,19,y-8,28,y+9)
        b.line(SKY,(17,y-5),(21,y-8),(25,y-8))
        b.rect(INK,11,y,36,y+1)
        b.line(GOLD,(12,y),(35,y))
        b.rect(SLATE,15,y+2,32,35)
    if level>=2:
        b.line(INK,(29,y-4),(39,y-12),width=6)
        b.line(BEAM,(29,y-4),(39,y-12),width=4)
        b.line(CREAM,(29,y-5),(38,y-12))
        b.line(INK,(36,y-15),(42,y-9),width=3)
        b.line(SKY,(37,y-15),(42,y-10))
    if level>=3:
        for x in (18,24,30):
            window(b,x,y+5)
        b.line(INK,(13,27),(34,27))
    b.rect(INK,11,28,36,36)
    b.rect(BEAM,12,29,35,35)
    b.rect(CREAM,13,29,34,34)
    b.line(SEA,(26,29),(23,30),(23,32),(19,34))
    b.line(LOG,(15,31),(18,31),(21,33))
    b.line(RED,(28,31),(30,33))
    b.line(RED,(30,31),(28,33))
    if level>=4:
        standard(b,6,16,INDIGO,LILAC)
    if level>=5:
        b.line(GOLD,(23,8),(23,2))
        b.line(CREAM,(20,4),(27,4))
        b.dot(CREAM,(22,3),(24,5),(23,1))
        standard(b,38,17,INDIGO,LILAC)


def sanctuary(b,level):
    foundation(b,9,38)
    y = 22-level*3
    for x in (7,36):
        b.ellipse(PINE,x-2,30,x+4,37)
        b.ellipse(MOSS,x-2,29,x+3,34)
        b.line(SKY,(x,29),(x+1,32),(x+3,29))
        b.dot(MINT,(x+3,29),(x-1,32))
    if level<2:
        for x in (12,35):
            b.rect(INK,x-1,26,x+1,34)
            b.line(BEAM,(x,27),(x,33))
            b.dot(CREAM,(x,26))
    for i in range(level):
        for side in (-1,1):
            x=23+side*(4+i*3)
            h=20+i*3-level*2
            b.poly(INK,(x-3,34),(x-2,h),(x+1,h-3),(x+3,34))
            b.poly(BLUE,(x-1,33),(x-1,h),(x+1,h-1),(x+2,33))
            b.line(GREY,(x-2,h+4),(x-1,h),(x+1,h-2))
            b.line(SKY,(x,h+2),(x,h+6))
    for i in range(3):
        b.rect(INK,10+i*3,35-i*3,37-i*3,38-i*3)
        b.line(GREY,(11+i*3,35-i*3),(36-i*3,35-i*3))
        b.line(BLUE,(13+i*3,36-i*3),(35-i*3,36-i*3))
    b.poly(INK,(23,y-3),(30,22),(23,33),(16,22))
    b.poly(INDIGO,(23,y-1),(29,22),(23,31),(17,22))
    b.poly(PURPLE,(23,y),(23,29),(18,22))
    b.line(LILAC,(18,22),(23,y))
    b.line(MINT,(23,19),(25,23),(23,27),(21,23),(23,19))
    if level>=4:
        for x in (7,40):
            b.rect(INK,x-3,28,x+3,34)
            b.line(GOLD,(x-3,28),(x+3,28))
            b.poly(HEAT,(x-2,27),(x+1,20),(x+2,27))
            b.line(CREAM,(x,27),(x+1,23))
    if level==5:
        b.line(GOLD,(19,7),(23,3),(27,7))
        b.dot(CREAM,(23,2),(18,8),(28,8))


def town():
    d = Drawing(48,42,clip="town",count=30,pivot=(24,38))
    for row,draw in enumerate((hearth,booth,tavern,observatory,sanctuary)):
        for level in range(6):
            draw(d.cel("ink",row*6+level),level)
    return d


def fireflies():
    d = Drawing(32,32,clip="fireflies",pivot=(16,18),count=16,ms=120)
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for(let i=0;i<16;i++){
  const f=createFrame(32,32);
  for(const [x,y,t] of [[6,17,3],[27,10,7],[12,3,12],[23,21,2],[9,27,10]]){
    const r=[1,1,2,1,1][i-t+2]??0;
    if(r) sparkle(painterFor(f),x+Math.round((i-t)/3),y-Math.round((i-t)/3),r,hex("#ffffcc"),hex("#ffce36"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba = subprocess.check_output(["node","--input-type=module","-e",code],cwd=ROOT)
    for i in range(d.count):
        d.cel("ink",i).image.frombytes(rgba[4096*i:4096*(i+1)])
    return d


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="wharf-"))
    out.mkdir(exist_ok=True,parents=True)
    size = 0
    houses, landscape, lights = town(), district(), fireflies()
    for doc,columns in ((houses,6),(landscape,1),(lights,16)):
        doc.save(out / doc.clip, sheets=(columns,doc.count//columns))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=columns, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        name = doc.clip+".png"
        with Image.open(dest / name) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*(i%columns),doc.height*(i//columns),doc.width,doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*4, image.height*4), Image.Resampling.NEAREST).save(out / name)
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / name, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / name) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), name
    frames=[]
    sheet=Image.new("RGBA",(296,264))
    for j in range(6):
        frame=landscape.flatten(0)
        for row,dest in enumerate(((1,45),(50,45),(99,45),(25,1),(75,1))):
            frame.alpha_composite(houses.flatten(6*row+j),dest)
        sheet.paste(frame, (148*(j%2),88*(j//2)))
        for i in range(lights.count):
            f=frame.copy()
            f.alpha_composite(lights.flatten(i),(0,21))
            f.alpha_composite(lights.flatten((i+7)%16),(115,25))
            frames.append(f.resize((296,176), Image.Resampling.NEAREST))
    sheet.resize((1184,1056), Image.Resampling.NEAREST).save(out / "contact.png")
    frames[0].save(out / "wharf.webp", save_all=True, append_images=frames[1:], duration=120, lossless=True, loop=0)
    frames[-1].save(out / "still.png")
    ImageOps.grayscale(frames[-1]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
