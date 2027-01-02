"""Wet Pixels, six back-mounted standards. python -B tools/art/world-trophies.py [--ship|--check].
The actor shoulders remain the anchor; hinges, tassels and pennants move around the pole.
"""
import argparse
import json
from pathlib import Path
import re
import sys
import tempfile
from PIL import Image, ImageChops, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

ART = ROOT / "apps/mobile/public/art"
LIB = ROOT / "apps/mobile/src/art"
INK = "#181527"
WIND = [0, 1, 2, 1, 0, -1, -2, -1]


def colors(hexes):
    return ["#" + c for c in hexes.split()]


BRASS = colors("41202a 7a3a29 b26433 eda347 ffda7c fff1c0")
GORE = colors("430e2a 851633 c0223c f94743 ff9956 fff0ae")
SILK = colors("2d2043 553260 8f4e7e d07794 ffabb1 ffe5d2")
ICE = colors("122949 1e4e74 247ca8 46bbd8 9ae5ed f6ffff")
JADE = colors("112633 1d453a 327248 65a954 b3d85e f8f69a")
DUSK = colors("2f1e4d 4b3987 8062ca d08bea ffc6ef fff3ff")


def shape(b, fill, *path):
    b.poly(fill, *path)
    b.line(INK, *path, path[0])


def shaft(b):
    shape(b, BRASS[0], (2,43), (22,17), (27,18), (6,46))
    b.line(BRASS[2], (4,43), (22,20), width=2)
    b.line(BRASS[3], (5,41), (21,20))
    for x, y in [(10,33), (13,29), (16,25)]:
        b.line(INK, (x,y), (x+5,y+4), width=3)
        b.line(BRASS[2], (x,y), (x+5,y+4))
        b.line(BRASS[4], (x,y), (x+2,y+2))


def glint(b, x, y, i, ramp):
    if i == 1:
        b.line(ramp[3], (x-2,y), (x+2,y))
        b.line(ramp[4], (x,y-3), (x,y+3))
    if i in (0,1,2):
        b.line(ramp[5], (x,y-1), (x,y+1))
        b.line(ramp[5], (x-1,y), (x+1,y))


def sickle(b, i):
    # A red moon blade held by a ring. A drop beads at the lower point.
    shaft(b)
    shape(b, GORE[1], (38,4), (29,3), (21,6), (16,13), (16,20), (20,26),
          (27,29), (34,28), (40,24), (32,24), (27,21), (25,15), (29,8))
    b.poly(GORE[3], (35,4), (27,5), (21,8), (17,15), (17,19), (20,24), (24,26),
           (22,22), (21,16), (25,9))
    b.line(GORE[5], (33,4), (29,4), (21,7), (17,14))
    b.line(GORE[4], (17,15), (17,20), (21,25), (28,28), (33,27), (37,25))
    b.line(BRASS[3], (27,8), (24,14), (26,21), (31,24))
    shape(b, BRASS[3], (21,13), (25,17), (21,22), (17,17))
    b.line(GORE[1], (21,15), (21,20), width=2)
    b.line(BRASS[5], (19,16), (21,14), (22,15))
    b.line(INK, (34,6), (34,11))
    y = 16 + WIND[i] // 2
    shape(b, GORE[2], (34,10), (38,y), (34,y+4), (30,y))
    b.line(GORE[4], (34,12), (31,y), (33,y+2))
    b.dot(GORE[5], (33,15), (34,14))
    y = 26 + i * i // 4
    b.line(GORE[1], (34,y), (34,y+3), width=2)
    b.dot(GORE[3], (34,y+2))
    glint(b, 23, 7, i, GORE)


def hart(b, i):
    shaft(b)
    # Forked bone antlers, a hollow muzzle and two leather ties.
    for side in (-1, 1):
        def p(dx, y):
            return 27+side*dx, y
        dx = WIND[(i + 2 * side) % 8]
        shape(b, GORE[1], p(8,15),p(10,16),p(12+dx,25),p(14+dx,29),p(11+dx,27),p(9+dx,30))
        b.line(GORE[3], p(9,17), p(10+dx,25), p(12+dx,26))
        shape(b, BRASS[2], p(3,18),p(8,11),p(7,4),p(10,7),p(11,11),
              p(15,8),p(15,2),p(18,6),p(17,11),p(11,15),p(6,19))
        b.line(BRASS[4], p(5,17), p(9,12), p(9,8))
        b.line(BRASS[4], p(10,13), p(16,9), p(16,5))
        b.dot(BRASS[5], p(8,7), p(16,4))
    shape(b, BRASS[3], (21,15),(26,12),(33,15),(35,20),(31,23),(29,30),(25,30),(23,23),(19,20))
    b.poly(BRASS[5], (21,16),(26,13),(31,15),(27,17),(25,26),(23,21))
    b.line(BRASS[4],(27,18),(27,29),width=2)
    b.poly(INK,(21,18),(25,20),(24,22),(21,21))
    b.poly(INK,(33,18),(29,20),(30,22),(33,21))
    b.dot(GORE[3], (23,20), (31,20))
    b.line(BRASS[0],(27,25),(27,28))
    b.line(BRASS[2], (26,14),(27,15),(28,14))
    b.dot(BRASS[0], (25,23), (29,23))
    glint(b, 38, 12, (i+3)%8, BRASS)


def rime(b, i):
    shaft(b)
    for x,y,slant in ((20,9,-7),(34,8,7),(27,2,0)):
        shape(b, ICE[2], (x-5,20),(x+slant,y),(x+5,20),(x,25))
        b.poly(ICE[4], (x-4,19),(x+slant,y+2),(x,20),(x,23))
        b.line(ICE[5],(x+slant,y+2),(x-3,17))
        b.line(ICE[1],(x+2,20),(x,21))
    b.line(INK, (36,21),(36,29), width=3)
    b.line(ICE[3],(36,21),(36,28))
    shape(b,ICE[1], (14,17), (26,21), (39,16), (36,24), (26,28), (17,24))
    b.line(ICE[4],(16,19),(26,22),(37,18))
    b.line(ICE[3],(18,23),(26,27),(35,23))
    shape(b,DUSK[2],(26,18),(30,23),(26,29),(22,23))
    b.line(ICE[5], (26,20),(24,23),(26,25))
    glint(b,26,10,i,ICE)
    glint(b,19,21,(i+4)%8,ICE)
    y = 28 + i * 2
    b.dot(ICE[5 if i<4 else 3], (36+WIND[i],y))


def comet(b, i):
    shaft(b)
    # A star spindle draws a trailing thread in the wind.
    z = WIND[i]
    tail = WIND[(i-2)%8]
    shape(b,DUSK[2],(23,18),(31,19),(37,14+z),(44,4+tail),(42,17+z),(39,22+z),(32,26),(27,26))
    b.line(DUSK[4], (27,21),(35,18+z),(41,11+tail))
    b.line(DUSK[3], (34,23),(39,20+z))
    shape(b,BRASS[3], (24,2),(27,12),(36,15),(27,19),(24,31),(20,21),(10,16),(20,12))
    b.poly(BRASS[5],(24,5),(24,16),(13,16),(21,13))
    b.poly(DUSK[4],(24,16),(32,16),(26,19),(24,26))
    shape(b,DUSK[1],(24,10),(29,16),(24,22),(19,16))
    b.line(DUSK[4],(24,12),(21,16),(24,20))
    b.dot(DUSK[5],(24,15),(23,16),(24,16),(25,16),(24,17))
    glint(b, 35, 7, i, DUSK)
    glint(b, 14, 23, (i+5)%8, BRASS)
    b.dot(DUSK[4],(42+z,24-tail),(33+z,29+tail))


def lamp(b, i):
    shaft(b)
    # Suspended amber lantern under an iron crook. Wick changes direction
    # before the free end of the silk tassel does.
    b.line(INK,(18,24),(16,11),(20,5),(28,5),(32,9),width=5)
    b.line(BRASS[2],(18,24),(16,11),(20,5),(28,5),(32,9),width=3)
    b.line(BRASS[4],(16,14),(16,11),(20,4),(27,4))
    x=31+WIND[i]
    b.line(INK, (31,8), (x,14),width=3)
    b.line(BRASS[4], (31,8), (x,14))
    z=WIND[(i-2)%8]
    b.line(INK, (x,29), (x+z,33),(x+z*2,39),width=4)
    b.line(GORE[2], (x,29),(x+z,33),(x+z*2,38),width=2)
    b.dot(BRASS[4],(x+z,34),(x+z*2,38))
    shape(b,GORE[1],(x-10,15),(x-5,11),(x+5,11),(x+10,15),(x+7,17),(x+7,26),(x+4,30),(x-5,30),(x-7,26),(x-7,17))
    b.rect(BRASS[3], x-5,17,x+5,26)
    b.rect(BRASS[4], x-3,18,x+3,25)
    b.line(BRASS[5],(x-1,24),(x,21),(x+z,19),width=2)
    for y in (16,27):
        b.line(INK,(x-7,y),(x+7,y))
    b.line(BRASS[3],(x-7,14),(x-4,12),(x+3,12))
    b.line(BRASS[4],(x-4,29),(x+3,29))
    for dx in (-4,4):
        b.line(BRASS[1],(x+dx,17),(x+dx,26))
    glint(b, x-6, 14, (i+3)%8, BRASS)


def blossom(b, i):
    # A living branch fastened to a cut shaft.
    shaft(b)
    z=WIND[i]
    b.line(INK,(20,23),(17,12),(11,6),width=4)
    b.line(BRASS[2],(20,23),(17,12),(11,6),width=2)
    shape(b, JADE[2], (22,25),(24,14),(16,9),(20,10),(22,3),(31,7),(31,16),(41,8+z),(39,16+z),(43,20+z),(34,26))
    b.line(JADE[4],(22,24),(35,20),(41,10+z))
    b.line(JADE[3],(24,21),(26,12),(23,5))
    for x,y,k in ((13,9,1), (22,24,1), (29+z//2,13,2)):
        for dx,dy in [(0,-3),(-3,-1),(3,-1),(-2,3),(2,3)]:
            x1,y1=x+dx*k,y+dy*k
            shape(b,SILK[3],(x1-k*2,y1),(x1-k,y1-k*2),(x1+k,y1-k*2),(x1+2*k,y1),(x1,y1+2*k))
            b.line(SILK[5], (x1-k,y1-k), (x1,y1-k))
        b.rect(BRASS[0],x-k,y-k,x+k,y+k)
        b.dot(BRASS[5],(x,y),(x-1,y-1),(x+1,y))
        if k==2:
            b.line(BRASS[4],(x-1,y+1),(x+1,y+1))
            b.line(SILK[4],(x-1,y-4),(x,y-6))
            b.line(SILK[4],(x+3,y+1),(x+6,y-2))
    x=39+z; y=24+i*2
    b.line(SILK[3],(x,y),(x+2,y-1),width=2)
    b.dot(SILK[5],(x+1,y-1))


EMBLEMS = {
    "blood_sickle": sickle, "hart_skull": hart, "rime_crown": rime,
    "comet_spindle": comet, "ember_lantern": lamp, "apple_blossom": blossom,
}


def render(name, draw, out, args):
    doc=Drawing(48,48,count=8,clip=name.replace("_","-"),ms=135,pivot=(27,16),loop=True)
    for i in range(doc.count):
        draw(doc.cel("ink",i), i)
    doc.save(out/doc.clip,sheets=(8,1))
    dest=out/(doc.clip+"-atlas")
    meta=export(doc,dest,columns=8,godot=False)
    assert tuple(meta["pivot"])==doc.pivot
    for i,frame in enumerate(meta["clips"][doc.clip]["frames"]):
        assert frame["rect"]==[48*i,0,48,48] and frame["ms"]==135
    with Image.open(dest/(doc.clip+".png")) as png:
        sheet=png.convert("RGBA")
    assert sheet.size==(384,48) and not any(sheet.getchannel("A").histogram()[1:-1])
    path=ART/"events/trophies"/(name+".png")
    if args.ship:
        path.parent.mkdir(exist_ok=True,parents=True)
        sheet.save(path,optimize=True)
    if args.ship or args.check:
        with Image.open(path) as packed:
            assert packed.size==sheet.size and packed.convert("RGBA").tobytes()==sheet.tobytes(),name
    cels=[sheet.crop((48*i,0,48*i+48,48)) for i in range(8)]
    assert len({c.tobytes() for c in cels})>=6
    return cels


def composite(out,all_cels):
    sockets=re.findall(r"(\w+):\s*\[(\d+),\s*(-\d+)\]",(LIB/"worldTrophies.ts").read_text())
    cuts=[json.loads(line.strip().rstrip(",")) for line in (LIB/"realmCuts.ts").read_text().splitlines() if line.startswith("  {")]
    source=(LIB.parent/"render/worldTrophy.ts").read_text()
    offsets=[]
    for pose in ("idle","attack","hit"):
        row=re.search(r"\b"+pose+r":\s*(\[\[.*?\]\])",source)
        offsets.extend(json.loads(row.group(1)))
    assert len(offsets)==10
    enemies=ART/"refined-pixel/enemies"
    frames=[Image.new("RGBA",(176*7,164*((len(sockets)+6)//7)),"#423949") for _ in range(8)]
    shaft=all_cels[0][0].getchannel("A").crop((0,21,19,48))
    assert len(sockets)==len(re.findall(r'name: "\w+", zone:',(LIB/"refinedEnemies.ts").read_text()))
    keys=Image.new("RGBA",(176*7,164*6),"#38394d")
    focus=["root_boss","boar_elite","orren","vaelora","slime","glass_fox"]
    for i,(name,dx,dy) in enumerate(sockets):
        c=next((x for x in cuts if x["sprite"]==name),None)
        file=enemies/(name+("-darkwood" if name in ("spider","shuttlewidow") else "-v1")+".png")
        if c and (enemies/(c["region"]+"-"+name+".png")).exists():
            file=enemies/(c["region"]+"-"+name+".png")
        atlas=Image.open(file).convert("RGBA")
        body=atlas.crop((0,0,144,128))
        dx,dy=int(dx),int(dy)
        ax,ay={"spider":(56,88),"wolf":(64,88)}.get(name,(64,120))
        ox=i%7*176+82
        oy=i//7*164+150
        if c:
            wings=Image.open(ART/"realm-gestures"/(c["region"]+"-"+name+".png")).convert("RGBA")
            rear=wings.crop((0,0,c["width"],c["height"]))
        for j,s in enumerate(frames):
            if c:
                s.alpha_composite(rear,(ox-c["anchorX"],oy-c["anchorY"]))
            s.alpha_composite(all_cels[(i+i//6)%6][j],(ox+dx-27,oy+dy-16))
            s.alpha_composite(body,(ox-ax,oy-ay))
        # Check that the lower shaft enters the actor on each living key.
        # The wolf's 72x56 attack clip uses a different foot pivot.
        for k,(mx,my) in enumerate(offsets):
            rear_pose=Image.new("RGBA",(176,164))
            if c:
                w,h=c["width"],c["height"]
                j=[0,1,2,3,5,7,9,11,12,13][k]
                x,y=j%6*w,j//6*h
                rear_pose.alpha_composite(wings.crop((x,y,x+w,y+h)),(80-c["anchorX"],155-c["anchorY"]))
            x,y=k%4*144,k//4*128
            bw,bh=(72,96) if name=="wolf" and 4<=k<8 else (ax,ay)
            body_pose=Image.new("RGBA",rear_pose.size)
            body_pose.alpha_composite(atlas.crop((x,y,x+144,y+128)),(80-bw,155-bh))
            mask=ImageChops.lighter(rear_pose.getchannel("A"),body_pose.getchannel("A"))
            u,v=80+dx+mx-27,155+dy+my-16
            contact=ImageChops.multiply(mask.crop((u,v+21,u+19,v+48)),shaft)
            assert contact.histogram()[255]>=12,(name,k,"loose shaft")
            columns=[0,2,4,5,6,8,9]
            if name in focus and k in columns:
                row=focus.index(name)
                rear_pose.alpha_composite(all_cels[row][k%8],(u,v))
                rear_pose.alpha_composite(body_pose)
                keys.alpha_composite(rear_pose,(176*columns.index(k),164*row))
    keys.save(out/"pose-checks.png")
    first=frames[0]
    first.save(out/"mounted.png")
    first.save(out/"mounted.apng",save_all=True,append_images=frames[1:],duration=135,loop=0)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--ship",action="store_true")
    mode.add_argument("--check",action="store_true")
    args=parser.parse_args()
    base=ROOT/"artifacts/finish/world-trophies"
    base.mkdir(exist_ok=True,parents=True)
    out=Path(tempfile.mkdtemp(dir=base))
    cells=[render(name,draw,out,args) for name,draw in EMBLEMS.items()]
    preview=Image.new("RGBA",(384,288),"#41404f")
    for row,cels in enumerate(cells):
        for i,cel in enumerate(cels):
            preview.alpha_composite(cel,(48*i,48*row))
    preview.resize((1152,864), Image.Resampling.NEAREST).save(out/"contact.png")
    ImageOps.grayscale(preview).save(out/"values.png")
    composite(out,cells)
    print(out)


if __name__=="__main__":
    main()
