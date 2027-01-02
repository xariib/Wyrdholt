"""Original 16px enamel for the seven collections. Export with Wet Pixels, no runtime."""
import argparse
from pathlib import Path
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

DEST = ROOT / "apps/mobile/public/art/regalia"
INK, SHADE, COPPER, BRASS, RIM, WHITE = "#0e111e","#432335","#87442d","#ce803b","#ffce70","#fff6ca"
THREAD = [
    ("#701c32","#c74622","#ff9832","#ffe899"),  # lantern
    ("#183838","#386547","#8ab858","#e1f59b"),  # traveller
    ("#1b2d53","#235883","#63b4da","#dbfbff"),  # ripples
    ("#29213d","#226158","#61ab80","#b9ed91"),  # thorn
    ("#4e1532","#9e2443","#ef5550","#ffbc84"),  # embers
    ("#103341","#147669","#43c8a9","#ceffe4"),  # reeds
    ("#291f45","#473d77","#9888ca","#f0e2ff"),  # iron
]

# Each clasp is a 7px corner. The two middle pixels can stretch along any header.
CLASPS = [
    ["gggggc.","gcsbsgg","gs.H.sc","gbHXHbk","gs.M.k.","cgsbk..",".gck..."],
    ["gggggc.","gsccggg","gcs.Hsk","gc.HMkk","gHgMsk.","cgskk..",".gk...."],
    ["ggggggg","gssssss","gsHkMMk","gsksHkk","gsMHMk.","gsMkk..","gsk...."],
    ["ggggggg","gs.HMsk","gsHMs.k","gHMs.k.","gMs.k..","gs.k...","gkk...."],
    ["ggggggg","gcsbssk","gsMskk.","gbkHMk.","gskMHk.","gskkk..","gk....."],
    ["ggggggg","gsHsHsk","gHMsMk.","gssMk..","gHMk...","gsk....","gk....."],
    ["ggggggg","gcssscg","gsgggsk","gsgHXsk","gsgMMkk","gcskkk.","ggkk..."],
]


def draw(doc, theme):
    d, m, l, h = THREAD[theme]
    def cel(index):
        return doc.cel("ink", theme * 9 + index)

    # Flare, crossed light with smaller distant sparks.
    b = cel(0)
    for x, y, r in [(11,4,3),(12,12,2),(5,9,5),(2,2,2)]:
        b.poly(d,(x,y-r),(x+1,y-1),(x+r,y),(x+1,y+1),(x,y+r),(x-1,y+1),(x-r,y),(x-1,y-1))
        b.line(l,(x,y-r+1),(x,y+r-1))
        b.line(h,(x-r+1,y),(x+r-1,y))
        b.dot(WHITE,(x,y))

    # Cloak pin with a faceted lens.
    b = cel(1)
    b.line(INK,(2,14),(13,2),width=3)
    b.line(RIM,(2,14),(13,2))
    b.poly(INK,(1,6),(7,1),(14,6),(14,9),(8,14),(1,9))
    b.poly(BRASS,(2,6),(7,2),(13,6),(13,9),(8,13),(2,9))
    b.line(RIM,(2,7),(7,2),(12,6))
    b.poly(d,(3,7),(7,3),(12,7),(8,12))
    b.poly(m,(4,7),(7,4),(11,7),(8,10))
    b.poly(l,(4,7),(7,4),(8,7))
    b.dot(h,(6,6),(7,5),(8,9))
    b.dot(WHITE,(2,7),(12,8),(7,6))
    b.line(RIM,(11,4),(13,2),(14,3))
    b.dot(WHITE,(13,2))

    # Thick traveller's mantle with sheepskin neck, cuffs and belt.
    b = cel(2)
    b.poly(INK,(1,5),(5,1),(10,1),(14,5),(15,10),(12,11),(12,14),(3,14),(3,11),(0,10))
    for sign in (-1,1):
        x = lambda u: 7 + (sign > 0) + sign*u
        b.poly(m,(x(0),5),(x(3),3),(x(5),5),(x(6),9),(x(4),9),(x(3),7),(x(3),13),(x(0),12))
        b.line(d,(x(3),6),(x(2),8),(x(3),12))
        b.line(l,(x(5),5),(x(6),8))
        b.line(BRASS,(x(4),9),(x(6),9))
        b.line(h,(x(2),2),(x(4),3),(x(1),5))
        b.line(l,(x(4),4),(x(1),6))
        b.line(d,(x(1),7),(x(1),12))
        b.line(l,(x(3),11),(x(3),13),(x(2),13))
        b.dot(h,(x(3),11))
    b.line(SHADE,(4,9),(11,9))
    b.line(RIM,(7,9),(8,9))
    b.dot(WHITE,(7,6),(8,6),(4,9),(12,9))

    # A lit tent against a crescent and pines.
    b = cel(3)
    b.poly(INK,(0,14),(3,3),(6,3),(10,8),(12,5),(15,14))
    for x,y in [(4,2),(12,5)]:
        for i in [3,0]:
            b.poly(m,(x,y+i),(x+2,y+i+5),(x-3,y+i+5))
            b.line(l,(x,y+i),(x-2,y+i+4))
    b.poly(INK,(1,14),(7,5),(14,14))
    b.poly(BRASS,(3,13),(7,6),(12,13))
    b.line(RIM,(3,13),(7,6),(9,9))
    b.poly(SHADE,(5,13),(7,9),(9,13))
    b.line(WHITE,(10,1),(9,2),(9,3),(10,4),(12,4))
    b.dot(h,(13,2),(7,3))

    b = cel(4)
    colors = dict(g=BRASS,c=COPPER,s=d,b=RIM,H=h,M=l,X=WHITE,k=INK)
    for i in (0,1):
        for j in (0,1):
            for y,row in enumerate(CLASPS[theme]):
                for x,c in enumerate(row):
                    if c != ".":
                        b.dot(colors[c], (15-x if i else x,15-y if j else y))
    for a in range(7,9):
        b.dot(BRASS,(a,0),(a,15),(0,a),(15,a))
        b.dot(d,(a,1),(a,14),(1,a),(14,a))

    b = cel(5)
    b.poly(INK,(0,3),(5,7),(7,1),(10,7),(15,3),(13,13),(2,13))
    b.poly(BRASS,(1,5),(5,8),(7,3),(10,8),(14,5),(12,12),(3,12))
    b.line(RIM,(1,5),(5,8),(7,3),(10,8),(14,5))
    b.line(SHADE,(3,10),(12,10))
    b.line(RIM,(3,11),(12,11))
    b.poly(d,(5,9),(7,6),(10,9),(7,12))
    b.line(l,(7,7),(7,10),width=2)
    b.dot(h,(7,8))
    b.dot(WHITE,(1,4),(7,2),(14,4),(3,11))

    # Short carved lyre.
    b = cel(6)
    b.line(INK,(2,2),(4,11),(7,14),(11,11),(13,2),width=4)
    b.line(BRASS,(2,2),(4,11),(7,14),(11,11),(13,2),width=2)
    b.line(RIM,(2,2),(4,10),(7,13),(11,10),(13,2))
    b.line(COPPER,(3,4),(12,4),width=2)
    b.line(m,(5,11),(7,12),(9,11))
    for x in (5,7,9):
        b.line(l,(x,5),(x,10))
        b.dot(h,(x,5))
    b.dot(WHITE,(2,2),(13,2),(4,10),(7,13))
    b.line(h,(4,3),(11,3))

    b = cel(7)
    b.poly(INK,(3,11),(3,5),(6,3),(6,1),(9,1),(9,3),(12,5),(12,11),(8,15))
    b.line(BRASS,(6,4),(6,2),(9,2),(9,4))
    b.poly(m,(4,10),(4,6),(8,5),(11,6),(11,10),(8,12))
    b.poly(l,(5,10),(6,7),(7,9),(9,6),(10,10),(8,11))
    b.line(h,(7,10),(8,8))
    b.line(BRASS,(4,5),(11,5))
    b.line(BRASS,(4,11),(11,11))
    b.line(RIM,(4,5),(7,5))
    b.dot(WHITE,(6,2),(7,10),(5,11),(8,13))
    b.dot(l,(1,7),(14,9),(13,3),(2,12))

    b = cel(8)
    b.poly(INK,(2,2),(13,2),(13,14),(8,12),(2,15))
    b.poly(m,(3,3),(12,3),(12,13),(8,11),(3,13))
    b.line(d,(10,3),(10,11),(11,11),width=2)
    b.line(l,(4,4),(4,11))
    b.line(RIM,(1,2),(14,2))
    b.line(COPPER,(2,3),(13,3))
    glyphs = [
        [(7,10),(7,5),(5,7),(7,9),(9,7),(7,5)],
        [(5,7),(9,7),(7,5),(7,10)],
        [(5,6),(7,8),(9,6),(9,9),(7,10),(5,9)],
        [(5,5),(7,7),(9,5),(7,7),(7,10),(5,8)],
        [(6,5),(6,8),(9,6),(9,9),(7,10)],
        [(5,6),(5,9),(7,7),(9,9),(9,6)],
        [(5,8),(7,5),(9,8),(7,7),(7,10)],
    ]
    b.line(h,*glyphs[theme])
    b.dot(WHITE,(1,2),(14,2),glyphs[theme][0])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proof", type=Path)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--ship", action="store_true")
    modes.add_argument("--check", action="store_true")
    args = parser.parse_args()
    out = args.proof or Path(tempfile.mkdtemp())
    out.mkdir(parents=True, exist_ok=True)
    doc = Drawing(16, 16, count=63, clip="enamel", pivot=(8,8))
    for t in range(7):
        draw(doc, t)
    doc.save(out / "proof", sheets=(9,7))
    meta = export(doc, out/"atlas", columns=9, godot=False)
    assert tuple(meta["pivot"]) == (8,8)
    for n,f in enumerate(meta["clips"]["enamel"]["frames"]):
        assert f["rect"] == [16*(n%9),16*(n//9),16,16]
    sheet = Image.open(out/"atlas"/"enamel.png").convert("RGBA")
    assert not any(sheet.getchannel("A").histogram()[1:-1])
    images = {"enamel": sheet, **{f"frame-{t}": doc.flatten(9*t+4) for t in range(7)}}
    for key,im in images.items():
        dest = DEST / (key+".png")
        if args.ship:
            DEST.mkdir(exist_ok=True)
            im.save(dest, optimize=True)
        if args.ship or args.check:
            with Image.open(dest) as saved:
                assert saved.size == im.size and im.tobytes() == saved.convert("RGBA").tobytes()
    contact = Image.new("RGB",(162,126),"#172430")
    for n in range(63):
        im = doc.flatten(n)
        contact.paste(im, (18*(n%9)+1,18*(n//9)+1), im)
    contact.resize((810,630),Image.Resampling.NEAREST).save(out/"contact.png")
    ImageOps.grayscale(contact).resize((324,252),Image.Resampling.NEAREST).save(out/"values.png")


if __name__ == "__main__":
    main()
