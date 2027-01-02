"""Author the five transition cels for Hands of Eternity on the 128 px Monk.
Run from the repository root with Python 3.10+ and Pillow 10+.
"""
import argparse
import tempfile
from pathlib import Path
from PIL import Image, ImageColor

from guard import INK, SHADOW, SKIN, TAN, LIT, SEAM, CLOTH, SUN, COLORS, fist
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

ROOT = Path(__file__).resolve().parents[2]

# Knuckles and elbow. The guard, full reach and rising release are different
# drawings; the knuckle plate and the equipped cuff follow both sockets.
KEYS = [
    ((57,64),(44,66),192),
    ((102,55),(87,54),96),
    ((101,47),(87,50),96),
    ((91,44),(81,53),160),
    ((85,52),(76,59),160),
]

def poses():
    doc=Drawing(128,128,count=len(KEYS),clip="eternity",ms=96,pivot=(64,120))
    for k,(hand,elbow,hold) in enumerate(KEYS):
        doc.frames[k].ms=hold
        doc.frames[k].sockets.update({"grip":hand,"elbow":elbow})
    # Wind up with the fist low at the waist, palm up.
    b=doc.cel("ink",0)
    b.poly(INK,(52,46),(55,53),(51,62),(57,61),(59,68),(49,71),(42,71),(39,68),(39,63),(43,53),(47,47))
    b.poly(SHADOW,(48,48),(53,53),(49,62),(55,64),(56,67),(49,70),(42,70),(40,67),(40,63),(44,53))
    b.poly(SKIN,(48,48),(52,54),(46,62),(40,66),(43,55))
    b.poly(TAN,(47,49),(50,51),(47,57),(42,61),(44,54))
    b.line(LIT,(43,55),(47,49),(50,48))
    b.poly(TAN,(41,66),(46,63),(55,62),(55,66),(45,69))
    b.line(LIT,(43,65),(48,63),(53,63))
    b.line(SEAM,(49,63),(50,68),width=2)
    b.line(CLOTH,(49,63),(50,66))
    b.dot(SUN,(49,63),(51,63))
    # Drive a low straight strike, raise through contact, fold inwards.
    for k in range(1,len(KEYS)):
        b=doc.cel("ink",k)
        (x,y),(u,v),_=KEYS[k]
        b.poly(INK,(70,47),(74,44),(78,44),(u+2,v-5),(u+5,v),(u+2,v+4),(u-2,v+5),(71,53))
        b.poly(SHADOW,(72,47),(76,45),(u+1,v-4),(u+4,v),(u+1,v+3),(u-2,v+4),(72,52))
        b.poly(SKIN,(72,47),(76,45),(u,v-4),(u+2,v),(u-2,v+2),(73,51))
        b.poly(TAN,(74,46),(77,45),(u,v-3),(u-2,v),(74,49))
        b.line(LIT,(73,46),(77,45),(u-2,v-4))
        b.poly(SHADOW,(u-2,v+1),(u,v-4),(x-2,y-3),(x+1,y+3),(u+4,v+4),(u,v+4))
        b.poly(SKIN,(u-1,v),(u+1,v-3),(x-2,y-3),(x,y+2),(u+4,v+3),(u,v+2))
        b.poly(TAN,(u+1,v-3),(x-2,y-3),(x-3,y+1),(u,v+1))
        b.line(LIT,(u,v-3),(x-3,y-3))
        b.line(SHADOW,(u,v+3),(u+3,v+3))
        b.line(INK,(u,v+4),(u+3,v+4),(x-2,y+3))
        if k>=3:
            b.poly(SKIN,(u+1,v+2),(u,v-1),(x-4,y),(x,y+3),(u+3,v+4))
            b.line(TAN,(u+1,v),(x-3,y))
        offset=0 if k==1 else 1 if k==2 else 4
        b.line(SEAM,(x-8,y+offset-3),(x-6+offset,y+offset+3),width=2)
        b.line(CLOTH,(x-8,y+offset-3),(x-6+offset,y+offset+2))
        b.dot(SUN,(x-8,y+offset-3),(x-7,y+offset-2))
    for k,(hand,_,_) in enumerate(KEYS):
        fist(doc.cel("ink",k),*hand)
    return doc

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--ship",action="store_true")
    args=parser.parse_args()
    base=ROOT/"artifacts/finish/strikes"
    base.mkdir(exist_ok=True,parents=True)
    out=Path(tempfile.mkdtemp(dir=base))
    doc=poses()
    doc.save(out/"keys",sheets=(len(KEYS),1))
    meta=export(doc,out/"atlas",columns=len(KEYS),godot=False)
    assert list(meta["pivot"])==[64,120]
    atlas=Image.open(out/"atlas/eternity.png").convert("RGBA")
    proof=Image.new("RGBA",(320,48),"#30444d")
    lines=["// Generated with python -B tools/art/forge-strikes.py --ship. Indexed into guardColors.",
           "export const eternityCels = ["]
    index={ImageColor.getrgb(c)+(255,):str(i) for i,c in enumerate(COLORS)}
    for n,((x,y),(u,v),_) in enumerate(KEYS):
        frame=atlas.crop((128*n,0,128*n+128,128))
        a,b,c,d=frame.getbbox()
        cells=frame.crop((a,b,c,d))
        proof.alpha_composite(cells,(n*64+32-cells.width//2,24-cells.height//2))
        lines.append(f"  {{ hand:[{x},{y}], elbow:[{u},{v}], x:{a}, y:{b}, rows:[")
        for j in range(cells.height):
            pixels = (cells.getpixel((i,j)) for i in range(cells.width))
            row="".join(index[p] if p[3] else "." for p in pixels)
            lines.append('    "' + row + '",')
        lines.append("  ]},")
    lines.append("] as const;")
    proof.resize((1280,192),Image.Resampling.NEAREST).save(out/"proof.png")
    print(out)
    path=ROOT/"apps/mobile/src/art/eternityCels.ts"
    src="\n".join(lines)+"\n"
    if args.ship:
        path.write_text(src,encoding="utf-8")
    assert path.read_text(encoding="utf-8")==src

if __name__=="__main__":
    main()
