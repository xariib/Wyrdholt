"""Six original village pennants for the World Events. Wet Pixels native 24 px."""
from pathlib import Path
import argparse
import tempfile
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

# Each hanging has its own cloth, raised embroidery and central beads.
SIGNS = [
    ("#632134", "#c73841", "#ff934e", ["...ooo...", "..oox....", ".oox.....", ".oox.....", ".ooox...o", "..oooooo.", "...xxx...", "....o....", "....x...."]),
    ("#343f2b", "#668044", "#ffc268", ["o.......o", "o.o...o.o", "xoo...oox", "..ox.xo..", "..xooox..", "...xox...", "...ooo...", "....x....", "....o...."]),
    ("#245582", "#5593bd", "#94f4ff", ["....o....", ".o..x..o.", "..o.o.o..", "...xxx...", "oxoxoxoxo", "...xxx...", "..o.o.o..", ".o..x..o.", "....o...."]),
    ("#34295f", "#684390", "#ed91e8", ["....o....", "....o....", "..o.x.o..", "...oxo...", "ooxxxxxoo", "...oxo...", "..o.x.o..", "....o....", "....o...."]),
    ("#742232", "#cd4633", "#ffbb34", ["..xxxxx..", "..o...o..", ".oooxooo.", ".oxoxoxo.", ".oxoxoxo.", ".oooxooo.", "..xxxxx..", "....o....", "...ooo..."]),
    ("#14564d", "#367452", "#ff998c", ["...ooo...", ".oooxooo.", ".oxxxxoo.", "..ooxoo..", "....x....", "oo..x..oo", ".ooxxxoo.", "...oxo...", "....x...."]),
]
INK, WOOD, BRASS, GOLD, CREAM = "#191622", "#6a4132", "#b5713e", "#ebba5e", "#fff3c1"

def signs():
    d=Drawing(24,24,clip="sky-signs",count=6,pivot=(12,1))
    for index,(shade,lit,silk,pattern) in enumerate(SIGNS):
        b=d.cel("ink",index)
        b.rect(INK,1,1,22,4)
        b.line(WOOD,(2,3),(21,3))
        b.line(BRASS,(2,2),(21,2))
        for x in (2,21):
            b.rect(INK,x-1,0,x+1,4)
            b.line(GOLD,(x,1),(x,3))
            b.dot(CREAM,(x,1))
        for row in range(19):
            indent=max(0,row-13)
            left,right=4+indent,19-indent
            b.rect(INK,left-1,3+row,right+1,3+row)
            b.rect(shade,left,3+row,right,3+row)
            if row<13:
                b.rect(lit,6,3+row,8,3+row)
                b.rect(lit,15,3+row,17,3+row)
            b.dot(GOLD if row%3 else BRASS,(left,3+row),(right,3+row))
        for x in (5,16):
            b.rect(INK,x,0,x+2,4)
            b.rect(lit,x+1,1,x+1,4)
        b.dot(GOLD,(11,21),(11,22),(12,22),(12,20))
        b.dot(CREAM,(11,21))
        for y,line in enumerate(pattern):
            for x,ch in enumerate(line):
                if ch!=".":
                    b.dot(INK,(8+x,7+y))
                    b.dot(silk if ch=="o" else CREAM,(7+x,6+y))
    return d

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--ship",action="store_true")
    args=parser.parse_args()
    base=ROOT/"artifacts/paths/world"
    base.mkdir(exist_ok=True,parents=True)
    out=Path(tempfile.mkdtemp(dir=base))
    print(out)
    doc=signs()
    doc.save(out/"pennants",sheets=(6,1))
    meta=export(doc,out/"atlas",columns=6,godot=False)
    assert list(meta["pivot"])==[12,1]
    atlas=Image.open(out/"atlas/sky-signs.png").convert("RGBA")
    atlas.resize((864,144),Image.Resampling.NEAREST).save(base/"signs.png")
    dest=ROOT/"apps/mobile/public/art/village/sky-signs.png"
    if args.ship:
        atlas.save(dest,optimize=True)
    assert atlas.tobytes()==Image.open(dest).convert("RGBA").tobytes()
