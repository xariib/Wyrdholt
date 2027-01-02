"""Wet Pixels. Four 13 px enamel mounts for fitted helmets and coats.
Render the proof and regenerate the inlined source with --ship."""
import argparse
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageColor

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

# Shell shadow and blue reflection, gold rim, edge, enamel and its facet.
INK, SHADE, PLATE, GOLD, EDGE, GLASS, FIRE = COLORS = (
    "#191824", "#373448", "#66627b", "#d19650", "#ffedb3", "#188890", "#94fae8")
NAMES = ("precision", "tempo", "bulwark", "mythic")
SIDE = 13

def enamels():
    doc = Drawing(SIDE, SIDE, count=4, clip="enamel", pivot=(6, 6), loop=False)
    # A pointed broadhead with a gilt ridge on the light-facing edge.
    b = doc.cel("ink", 0)
    b.poly(INK,(6,0),(12,10),(8,9),(6,12),(4,9),(0,10))
    b.poly(GOLD,(6,2),(10,9),(7,7),(6,10),(5,7),(2,9))
    b.line(EDGE,(6,2),(2,8),(4,7))
    b.poly(SHADE,(6,4),(8,8),(6,11),(4,8))
    b.poly(GLASS,(6,5),(7,8),(6,10),(5,8))
    b.line(FIRE,(6,6),(5,8))
    b.dot(EDGE,(6,5))
    b.line(PLATE,(7,4),(9,7))
    b.line(GOLD,(6,2),(8,5))

    # Spiral shell, swept back tail and a bright eye.
    b = doc.cel("ink", 1)
    b.poly(INK,(2,6),(5,2),(8,0),(7,2),(9,2),(12,6),(11,9),(9,10),(4,12),(5,10),(2,10),(0,7))
    b.poly(GOLD,(1,7),(5,4),(7,2),(7,3),(10,4),(11,7),(9,9),(5,11),(7,9),(4,9))
    b.line(EDGE,(2,7),(6,3),(9,3))
    b.ellipse(SHADE,4,4,10,9)
    b.poly(GLASS,(3,6),(7,4),(10,6),(8,8),(5,8))
    b.line(FIRE,(3,6),(6,5),(8,5),(9,6),(7,7))
    b.dot(EDGE,(6,5),(7,5))
    b.line(INK,(5,7),(6,6),(7,6))
    b.dot(PLATE,(7,7),(9,4),(8,4))

    # A stepped wall and a deep blue pointed shield below its parapet.
    b = doc.cel("ink", 2)
    b.poly(INK,(0,1),(3,1),(3,3),(4,3),(4,0),(8,0),(8,3),(9,3),(9,1),(12,1),(11,9),(6,12),(1,9))
    b.poly(GOLD,(1,2),(2,2),(2,4),(5,4),(5,1),(7,1),(7,4),(10,4),(10,2),(11,2),(10,8),(6,11),(2,8))
    b.line(EDGE,(2,7),(2,4),(5,4),(5,1),(6,1))
    b.poly(SHADE,(3,5),(9,5),(9,8),(6,10),(3,8))
    b.line(PLATE,(4,6),(8,6))
    b.poly(GLASS,(4,6),(8,6),(6,9))
    b.line(FIRE,(4,6),(6,6),(6,8))
    b.line(PLATE,(2,6),(2,8),(5,10))
    b.line(GOLD,(3,8),(5,9))
    b.line(EDGE,(5,6),(6,6))
    b.line(INK,(4,5),(7,5))
    b.dot(EDGE,(1,2),(10,2))

    # Openwork rising tree with a crystal suspended between its roots.
    b = doc.cel("ink", 3)
    b.poly(INK,(0,1),(4,3),(6,0),(8,3),(12,1),(11,7),(9,8),(6,12),(3,8),(1,7))
    b.poly(GOLD,(1,2),(5,4),(6,1),(7,4),(11,2),(10,6),(8,7),(6,11),(4,7),(2,6))
    b.poly(SHADE,(3,4),(6,5),(9,4),(8,6),(6,9),(4,6))
    b.line(EDGE,(2,3),(5,5),(6,2))
    b.line(GLASS,(4,6),(6,8),(8,6))
    b.line(FIRE,(6,4),(6,9))
    b.dot(EDGE,(6,5),(10,3))
    b.line(FIRE,(2,3),(4,5))
    b.line(GLASS,(10,3),(8,5))
    b.line(INK,(2,5),(5,8))
    b.line(INK,(10,5),(7,8))
    b.dot(GOLD,(3,7),(9,7),(6,10))
    return doc

def sunmetal():
    """Twin tines visible below the setting on promoted armor."""
    doc = Drawing(33, 21, count=1, clip="sunmetal", pivot=(16, 10), loop=False)
    b = doc.cel("ink", 0)
    for sign in (-1, 1):
        def points(*pairs):
            return [(16 + sign*x,y) for x,y in pairs]
        b.poly(INK,*points((0,6),(6,6),(11,4),(16,0),(14,7),(11,9),
                         (14,9),(10,13),(6,14),(0,20)))
        b.poly(GOLD,*points((0,7),(7,7),(14,3),(12,7),(8,10),(12,10),
                          (9,12),(5,13),(0,18)))
        b.poly(SHADE,*points((0,8),(3,9),(12,6),(8,9),(5,11),(0,16)))
        b.line(GLASS,*points((6,11),(9,8),(12,6)))
        b.line(FIRE,*points((5,11),(8,9),(10,8)))
        b.line(EDGE,*points((10,6),(14,3)))
        b.line(GLASS,*points((4,12),(0,18)))
        b.dot(GOLD,*points((11,11)))
    b.dot(EDGE,(16,17))
    return doc

def rows(cell):
    index = {ImageColor.getrgb(c)+(255,):str(i) for i,c in enumerate(COLORS)}
    for y in range(cell.height):
        yield "".join(index.get(cell.getpixel((x,y)), ".") for x in range(cell.width))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ship", action="store_true")
    args = parser.parse_args()
    base = ROOT/"artifacts/finish/folds"
    base.mkdir(exist_ok=True, parents=True)
    out = Path(tempfile.mkdtemp(dir=base))
    doc = enamels()
    doc.save(out/"keys", sheets=(4,1))
    meta = export(doc, out/"atlas", columns=4, godot=False)
    assert list(meta["pivot"]) == [6, 6]
    atlas = Image.open(out/"atlas/enamel.png").convert("RGBA")
    plate = sunmetal()
    plate.save(out/"sunmetal-keys", sheets=(1,1))
    meta = export(plate, out/"metal", columns=1, godot=False)
    assert list(meta["pivot"]) == [16, 10]
    wings = Image.open(out/"metal/sunmetal.png").convert("RGBA")
    proof = Image.new("RGBA", (160, 48), "#263e43")
    lines = ["// Wet Pixels. Rebuild with python -B tools/art/enamel.py --ship.",
             "export const enamels = {"]
    for n,name in enumerate(NAMES):
        cell = atlas.crop((n*SIDE,0,(n+1)*SIDE,SIDE))
        proof.alpha_composite(cell,(40*n+14,4))
        proof.alpha_composite(wings,(40*n+4,23))
        proof.alpha_composite(cell,(40*n+14,27))
        lines.append("  "+name+": [")
        lines.extend('    "' + row + '",' for row in rows(cell))
        lines.append("  ],")
    lines.append("} as const;")
    lines.append("export const sunmetal = [")
    lines.extend('  "' + row + '",' for row in rows(wings))
    lines.append("] as const;")
    proof.resize((960,288), Image.Resampling.NEAREST).save(base/"proof.png")
    src = "\n".join(lines)+"\n"
    path = ROOT/"apps/mobile/src/art/enamel.ts"
    if args.ship:
        path.write_text(src, encoding="utf-8")
    assert path.read_text(encoding="utf-8") == src
    print(out)

if __name__ == "__main__":
    main()
