"""Hand-painted recovery cels. Export a small indexed sheet and native TS rows
so the appearance builder can dye each sleeve before attaching gloves."""
import argparse
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageColor

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

INK, SHADOW, SKIN, TAN, LIT, SEAM, CLOTH, SUN = COLORS = (
    "#211727","#502937","#965043","#cc7651","#ffbd77","#704248","#e39c71","#fff0c1")
KEYS = [(52,61,44,63),(92,49,82,55),(85,51,76,59)]

def fist(b,x,y):
    # Foreshortened knuckles and the curled thumb under the fingers.
    b.poly(INK,(x-5,y-2),(x-2,y-5),(x+3,y-5),(x+5,y-2),(x+5,y+2),(x+3,y+4),(x-3,y+4),(x-5,y+1))
    b.poly(SHADOW,(x-4,y),(x-2,y-4),(x+3,y-4),(x+4,y-2),(x+3,y+3),(x-2,y+3))
    b.poly(TAN,(x-3,y-2),(x-1,y-4),(x+2,y-4),(x+4,y-2),(x+3,y+1),(x,y+1))
    b.line(SKIN,(x-4,y),(x-2,y+2),(x+2,y+2))
    b.line(SHADOW,(x+3,y),(x+2,y-2))
    b.line(SHADOW,(x-1,y-2),(x+1,y))
    b.line(LIT,(x-2,y-3),(x+2,y-4))
    b.dot(SUN,(x-1,y-4),(x+2,y-3))
    b.line(TAN,(x-2,y),(x,y+2),(x+2,y+2))
    b.dot(LIT,(x-1,y),(x+1,y+2))

def poses():
    doc=Drawing(128,128,count=3,clip="guard",ms=70,pivot=(64,120))
    b=doc.cel("ink",0)
    # Back elbow leads the load. Keep the fist below the jaw.
    b.poly(INK,(47,47),(54,53),(51,61),(55,68),(42,69),(39,64),(42,53))
    b.poly(SKIN,(47,49),(52,54),(48,62),(50,67),(42,67),(40,64),(43,55))
    b.poly(TAN,(47,49),(50,54),(45,60),(41,61),(43,55))
    b.line(LIT,(42,56),(47,50))
    b.line(SHADOW,(41,65),(44,67),(51,66))
    b.poly(SEAM,(43,60),(49,58),(51,65),(44,67))
    b.line(CLOTH,(44,61),(48,59),(49,64))
    b.dot(SUN,(45,61),(46,60),(48,62))
    fist(b,*KEYS[0][:2])
    for key in (1,2):
        b=doc.cel("ink",key)
        x,y,u,v=KEYS[key]
        b.poly(INK,(72,45),(77,44),(u+3,v-4),(x-3,y-3),(x+2,y+3),(u+1,v+4),(u-4,v+3),(69,51))
        b.poly(SHADOW,(73,46),(77,45),(u+2,v-2),(x-3,y-2),(x,y+3),(u+1,v+3),(u-3,v+2),(70,51))
        b.poly(SKIN,(74,46),(77,45),(u+2,v-2),(u,v+2),(u-3,v+1),(72,50))
        b.line(TAN,(73,47),(77,46),(u+1,v-2))
        b.line(LIT,(74,46),(77,46))
        b.poly(TAN,(u-2,v),(u,v-3),(x-2,y-2),(x-1,y+3),(u+1,v+2))
        b.line(LIT,(u-1,v-2),(x-3,y-2))
        b.line(SKIN,(u+1,v+2),(x-2,y+3))
        b.line(SEAM,(x-8,y+1),(x-5,y+5),width=2)
        b.line(CLOTH,(x-7,y),(x-4,y+4))
        b.dot(SUN,(x-7,y),(x-6,y+1))
        fist(b,x,y)
    return doc

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--ship",action="store_true")
    args=parser.parse_args()
    base=ROOT/"artifacts/class-motion-review"
    base.mkdir(exist_ok=True,parents=True)
    out=Path(tempfile.mkdtemp(dir=base))
    doc=poses()
    doc.save(out/"keys",sheets=(3,1))
    meta=export(doc,out/"atlas",columns=3,godot=False)
    assert list(meta["pivot"])==[64,120]
    atlas=Image.open(out/"atlas/guard.png").convert("RGBA")
    proof=Image.new("RGBA",(192,36),"#243744")
    lines=["// Generated with python -B tools/art/guard.py --ship. Source coordinates on a 128px body.",
           "export const guardColors = ["+", ".join('"'+c+'"' for c in COLORS)+"] as const;",
           "export const guardCels = ["]
    index={ImageColor.getrgb(c)+(255,):str(i) for i,c in enumerate(COLORS)}
    for n,(x,y,u,v) in enumerate(KEYS):
        frame=atlas.crop((128*n,0,128*n+128,128))
        a,b,c,d=frame.getbbox()
        cells=frame.crop((a,b,c,d))
        proof.alpha_composite(cells,(n*64+32-cells.width//2,18-cells.height//2))
        lines.append(f"  {{ hand:[{x},{y}], elbow:[{u},{v}], x:{a}, y:{b}, rows:[")
        for j in range(cells.height):
            row="".join(index.get(cells.getpixel((i,j)),".") for i in range(cells.width))
            lines.append('    "' + row + '",')
        lines.append("  ]},")
    lines.append("] as const;")
    proof.resize((960,180),Image.Resampling.NEAREST).save(base/"guard-proof.png")
    path=ROOT/"apps/mobile/src/art/guardCels.ts"
    src="\n".join(lines)+"\n"
    if args.ship:
        path.write_text(src,encoding="utf-8")
    assert path.read_text(encoding="utf-8")==src

if __name__=="__main__":
    main()
