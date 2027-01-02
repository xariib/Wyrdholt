"""Wet Pixels. Elder Ascension crests and the Golden Bough.

python -B tools/art/ascension.py [--ship | --check] [--proof PATH]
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

PUBLIC = ROOT / "apps/mobile/public/art/elder"
INK, SLATE, BLUE, GREY = "#121528", "#243349", "#506586", "#9abac9"
COAL, LOG, OAK, LEAF = "#3e2638", "#724037", "#ba6848", "#ffae6a"
BEAM, GOLD, CREAM = "#d78947", "#ffcb68", "#fff4c0"
PINE, MOSS, LIME, WAX = "#153539", "#388366", "#a9cf60", "#eefca5"
TEAL, SEA, SKY, MINT = "#175467", "#36999b", "#6edebe", "#d0ffdf"
SCARLET, RED, HEAT = "#872538", "#e34842", "#ff7d32"
INDIGO, PURPLE, LILAC, FROST = "#412c5c", "#835996", "#d5a5eb", "#ebfaff"


def badges():
    d=Drawing(20,20,count=10,pivot=(10,10),clip="crowns")
    for i,c in enumerate((GOLD,LILAC,LEAF,SKY,LILAC,HEAT,LIME,FROST,RED,CREAM)):
        b=d.cel("ink",i)
        b.poly(INK,(2,5),(10,1),(17,5),(18,13),(10,19),(1,13))
        b.line(OAK,(2,9),(0,6),(0,12),(4,16),(10,19),(15,16),(19,12),(19,6),(17,9))
        b.line(GOLD,(0,8),(2,12),(6,15),(10,18),(14,15),(17,12),(19,8))
        b.poly(COAL,(7,2),(4,4),(1,0),(2,6),(5,8))
        b.poly(COAL,(12,2),(15,4),(18,0),(17,6),(14,8))
        b.line(c,(6,3),(4,5),(1,2))
        b.line(c,(13,3),(15,5),(18,2))
        b.dot(CREAM,(1,1),(18,1),(10,18))
        b.dot(c,(2,11),(17,11))
    # Golden Bough, branching velvet leaves above a bronze trunk.
    b=d.cel("ink",0)
    b.line(BEAM,(8,15),(10,11),(9,6),(11,3),width=2)
    b.line(GOLD,(6,7),(9,10),(14,6))
    b.line(CREAM,(9,15),(10,12),(10,9))
    for x,y in ((5,8),(12,4),(15,8),(7,5)):
        b.poly(GOLD,(x-1,y),(x,y-3),(x+2,y),(x,y+1))
        b.dot(WAX,(x,y-1))
    # Star Gate and Skybreaker.
    b=d.cel("ink",1)
    b.ellipse(PURPLE,5,3,14,15)
    b.ellipse(INDIGO,7,5,12,13)
    b.line(LILAC,(6,7),(7,5),(10,3),(13,6))
    b.line(CREAM,(10,6),(10,12))
    b.line(MINT,(7,9),(12,9))
    b=d.cel("ink",2)
    b.poly(RED,(4,11),(15,3),(13,12),(8,15))
    b.poly(HEAT,(5,11),(14,5),(11,12),(8,15))
    b.ellipse(GOLD,5,9,10,14)
    b.ellipse(CREAM,6,10,8,12)
    b.line(CREAM,(10,8),(14,4))
    # Thunderclap fork, Umbra Mantle crescent and veil.
    b=d.cel("ink",3)
    b.poly(SEA,(5,8),(12,2),(10,7),(15,7),(7,16),(9,9))
    b.line(FROST,(11,4),(7,8),(12,8),(8,14))
    b.line(SKY,(10,8),(13,11),(11,13))
    b=d.cel("ink",4)
    b.ellipse(LILAC,5,3,14,12)
    b.ellipse(INDIGO,8,2,15,10)
    b.poly(PURPLE,(6,11),(13,11),(15,14),(11,13),(9,16),(7,13),(4,14))
    b.line(FROST,(6,6),(6,9),(9,11))
    b.dot(GOLD,(12,5))
    # Funeral Pyre, Thornwall, Diamond Dust.
    b=d.cel("ink",5)
    b.poly(RED,(9,16),(5,11),(6,6),(8,9),(11,1),(12,8),(15,6),(14,12))
    b.poly(HEAT,(9,15),(6,11),(8,10),(11,5),(11,11),(14,8),(12,14))
    b.poly(CREAM,(8,13),(10,9),(11,13),(10,15))
    b=d.cel("ink",6)
    b.poly(MOSS,(5,6),(9,2),(14,6),(14,11),(10,15),(5,11))
    b.line(LIME,(5,6),(9,3),(14,6),(14,10),(10,15),(5,10),(5,6))
    b.line(WAX,(10,13),(10,7),(7,6))
    b.line(WAX,(7,8),(10,10),(13,7))
    b=d.cel("ink",7)
    b.poly(BLUE,(10,3),(15,9),(10,15),(4,9))
    b.line(SKY,(10,3),(15,9),(10,15),(4,9),(10,3))
    b.line(FROST,(10,2),(10,16))
    b.line(FROST,(4,9),(15,9))
    b.dot(CREAM,(7,5),(13,5),(14,13),(6,13))
    # Red Tithe jewel and Pack Leader mask.
    b=d.cel("ink",8)
    b.poly(SCARLET,(10,2),(15,10),(12,15),(8,15),(5,10))
    b.poly(RED,(10,3),(13,11),(11,14),(7,13),(6,10))
    b.line(CREAM,(8,8),(7,10),(8,12))
    b.dot(LEAF,(11,12))
    b=d.cel("ink",9)
    b.poly(BLUE,(5,3),(9,6),(11,6),(15,3),(14,8),(16,11),(12,12),(10,16),(7,12),(4,11),(6,8))
    b.poly(GREY,(6,5),(9,8),(11,8),(14,5),(12,10),(14,11),(11,12),(10,15),(7,11))
    b.dot(INK,(10,13),(7,9),(12,9))
    b.dot(GOLD,(8,9),(11,9))
    b.line(FROST,(9,11),(10,12))
    return d


def bough():
    d=Drawing(224,36,pivot=(149,30),clip="bough")
    b=d.cel()
    for y,c in ((0,INK),(5,"#352340"),(11,"#723847"),(16,"#bb5d46"),(21,"#e99e54"),(24,"#9c544d")):
        b.rect(c,0,y,223,35)
    b.ellipse(CREAM,138,4,162,28)
    for x,y in ((117,11),(137,14),(152,19),(162,8),(175,10),(185,6),(203,15)):
        b.line(LEAF,(x-11,y),(x+4,y))
        b.line(GOLD,(x-6,y-1),(x+6,y-1))
    for x,y in ((15,18),(43,12),(72,17),(84,18),(104,14),(126,16),(141,19),(163,16),(187,12),(193,15),(221,11)):
        b.poly("#523046",(x-26,32),(x,y),(x+26,32))
        b.line(OAK,(x-10,y+6),(x,y),(x+11,y+7))
    for x,y in ((79,5),(100,7),(119,2),(175,2),(197,8),(214,4)):
        b.dot(GOLD,(x,y))
    for x in range(0,225,2):
        y=23+x*37%7
        b.poly("#282439",(x-4,33),(x,y),(x+5,33))
    b.rect(INK,0,31,223,35)
    for sign in (-1,1):
        def q(x,y):
            return (149+sign*x,y)
        b.poly(COAL,q(0,30),q(4,29),q(18,33),q(0,33))
        b.line(OAK,q(0,28),q(6,29),q(14,32))
        b.line(INK,q(1,32),q(0,25),q(3,19),q(2,12),q(6,6),width=4)
        b.line(OAK,q(2,29),q(3,23),q(5,20),q(4,12))
        for x,y in ((20,26),(30,24),(41,19),(57,12)):
            b.rect(INK,149+x*sign-3,y,149+x*sign+3,32)
            b.poly(INK,q(x-4,y),q(x,y-4),q(x+4,y))
            b.line(OAK,q(x-4,y),q(x,y-4),q(x+4,y))
            b.line(OAK,q(x-3,y+1),q(x+3,y+1))
            b.dot(GOLD,q(x-1,y+4),q(x,y+5))
        for x,y in ((13,9),(25,13),(20,21),(9,17)):
            b.line(INK,q(2,21),q(x-5,y+6),q(x,y),width=2)
            b.line(LOG,q(x-4,y+6),q(x-6,y-2))
            b.ellipse(BEAM,*q(x-sign*6,y-3),*q(x+sign*7,y+3))
            b.ellipse(GOLD,*q(x-sign*4,y-4),*q(x+sign*4,y))
            b.line(CREAM,q(x-3,y-3),q(x+2,y-3))
            b.dot(HEAT,q(x+1,y+2),q(x+3,y+1))
            b.dot(GOLD,q(x+6,y-2),q(x+6,y+1),q(x-5,y+2),q(x+1,y+4))
            b.dot(BEAM,q(x+5,y+5),q(x-2,y+4),q(x+3,y+4),q(x-4,y+3))
    b.line(INK,(149,29),(151,18),(148,11),(149,4),width=3)
    for x in range(140,161,5):
        b.ellipse(BEAM,x-5,3,x+4,8)
        y=2+x%3-1
        b.ellipse(GOLD,x-4,y,x+3,6)
        b.dot(CREAM,(x-1,y),(x+1,y+1))
        b.dot(BEAM,(x-3,5),(x,4))
    for x,y in ((80,22),(95,24),(108,26),(130,31),(177,27),(189,24),(208,21)):
        b.line(GREY,(x-6,y+4),(x,y+1),(x+4,y+5))
        b.line(INK,(x-7,y+3),(x,y),(x+6,y+5),width=2)
    return d


def gleam():
    d=Drawing(64,34,pivot=(32,30),clip="gleam",count=12,ms=140)
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for(let i=0;i<12;i++){
  const f=createFrame(64,34);
  for(const [x,y,t] of [[13,11,3],[24,4,5],[42,8,7],[59,11,10],[32,20,5]]){
    const r=[1,3,1][i-t+1]??0;
    if(r) sparkle(painterFor(f),x,y,r,hex("#fffff8"),hex("#ffce36"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba=subprocess.check_output(["node","--input-type=module","-e",code],cwd=ROOT)
    size=d.width*d.height*4
    for i in range(d.count):
        b=d.cel("ink",i)
        b.image.frombytes(rgba[i*size:(i+1)*size])
        for x,y,t in ((9,14,0),(56,11,6),(20,7,3),(49,20,10)):
            j=(t+i)%12
            u=x+(0,1,2,2,1,-1,-2,-2,-1,0,1,2)[j]
            v=y+round((31-y)*j/11)
            b.dot(GOLD,(u,v),(u+1,v-j%2))
            b.dot(CREAM,(u-1,v))
    return d


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="ascension-"))
    out.mkdir(exist_ok=True,parents=True)
    size = 0
    crests, landscape, lights = badges(), bough(), gleam()
    for doc,columns in ((crests,10),(landscape,1),(lights,12)):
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
    sheet=Image.new("RGBA",(448,260),INK)
    for i in range(lights.count):
        frame=landscape.flatten(0)
        frame.alpha_composite(lights.flatten(i),(117,0))
        sheet.paste(frame,(224*(i%2),36*(i//2)))
        frames.append(frame.resize((448,72),Image.Resampling.NEAREST))
    for j in range(crests.count):
        sheet.alpha_composite(crests.flatten(j).resize((40,40),Image.Resampling.NEAREST),(6+44*j,218))
    sheet.resize((896,520), Image.Resampling.NEAREST).save(out / "contact.png")
    frames[0].save(out / "gleam.webp", save_all=True, append_images=frames[1:], duration=140, lossless=True, loop=0)
    frames[-1].save(out / "still.png")
    ImageOps.grayscale(frames[-1]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
