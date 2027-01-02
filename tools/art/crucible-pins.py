"""Five weekly Crucible pins and a PixelFX glint. Use --proof DIR [--ship|--check]."""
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

PUBLIC = ROOT / "apps/mobile/public/art/rewards"
INK, SHADE, RUST, BRASS, OCHRE, GOLD, EDGE = "#0e111e","#432335","#803a29","#b66b31","#e59438","#ffd068","#fff6ca"
STEEL, SILVER, PEARL = "#39435b","#819eb9","#d0eeef"
DEEP, TEAL, MINT = "#143645","#2e8785","#8ce3c6"
ASH, HEAT, COAL = "#751636","#e23930","#ff8138"


def insignia():
    doc = Drawing(20, 20, count=5, clip="pins", pivot=(10, 10))
    # Hammer, split feather, helm, stag and flame crown. Brass catches light on the left.
    b = doc.cel("ink", 0)
    b.line(INK, (14, 6), (4, 16), width=5)
    b.line(RUST, (13, 7), (4, 16), width=3)
    b.line(OCHRE, (11, 8), (3, 16))
    b.line(GOLD, (5, 16), (4, 15))
    b.poly(INK,(5, 5),(10, 0),(14, 4),(17, 5),(19, 9),(14, 14),(10, 10),(8, 10))
    b.poly(BRASS,(6, 5),(10, 1),(13, 5),(16, 6),(18, 9),(14, 13),(11, 9),(9, 9))
    b.line(GOLD,(6, 5),(10, 1),(13, 5),(16, 6))
    b.line(SHADE,(8, 7),(12, 3))
    b.line(INK,(12, 10),(16, 6))
    b.line(GOLD,(13, 11),(17, 7))
    b.line(EDGE,(7, 4),(10, 1))
    b.line(BRASS,(9,8),(7,10))
    b.line(GOLD,(8,8),(7,9))
    b.line(STEEL,(13,10),(16,7))
    b.line(SILVER,(14,11),(17,8))
    b.line(PEARL,(14,11),(16,9))
    b.dot(EDGE,(11, 6),(12, 6))
    b = doc.cel("ink", 1)
    for sign in (-1, 1):
        x = lambda u: 9 + (sign > 0) + sign*u
        for n in range(3):
            y = 2 + n*4
            k = 9-n
            b.poly(INK,(x(0),y+5),(x(5),y+2),(x(k),y-1),(x(k),y+3),(x(3),y+8),(x(0),y+8))
            b.poly(ASH,(x(1),y+5),(x(k-1),y+1),(x(k-1),y+3),(x(2),y+7))
            b.line(COAL,(x(2),y+5),(x(k-1),y+1))
            b.line(GOLD,(x(k-3),y+2),(x(k-1),y+1))
        b.line(INK,(x(0),6),(x(3),11),(x(0),18),width=2)
        b.line(BRASS,(x(0),7),(x(2),11),(x(0),17))
    b.line(EDGE,(9,9),(9,14))
    b.line(GOLD,(10,9),(10,14))
    b.line(COAL,(9,7),(9,5),(11,3))
    b.dot(GOLD,(9,5),(10,4))
    b.dot(EDGE,(9,10),(10,11))
    b = doc.cel("ink", 2)
    b.poly(INK,(3,16),(3,7),(7,3),(8,3),(9,0),(11,0),(12,3),(16,6),(17,16),(12,19),(10,15),(7,19))
    b.poly(STEEL,(4,15),(4,7),(8,4),(12,4),(15,7),(16,15),(12,17),(10,12),(7,17))
    b.poly(SILVER,(5,8),(5,7),(8,4),(10,4),(10,8))
    b.line(PEARL,(5,7),(7,5))
    b.line(GOLD,(3,9),(10,8),(16,9))
    b.line(INK,(4,10),(10,12),(15,10),width=2)
    b.line(TEAL,(5,11),(8,12))
    b.line(MINT,(6,11),(7,11))
    b.line(MINT,(12,11),(13,11))
    b.line(BRASS,(10,2),(10,15),width=2)
    b.line(GOLD,(9,2),(9,14))
    b.dot(EDGE,(9,3),(9,4),(4,9))
    b.line(SILVER,(4,12),(4,15),(7,17))
    b.line(SILVER,(14,13),(14,15),(12,17))
    b.dot(PEARL,(4,13),(9,9))
    b = doc.cel("ink", 3)
    for side in (-1, 1):
        x = lambda u: 9 + (side > 0) + side*u
        for start,u,v in ((7,8,2),(5,5,1),(3,2,4)):
            b.line(INK,(x(start-1),8),(x(u),v+3),(x(u),v),width=3)
            b.line(BRASS,(x(start-1),8),(x(u),v+3),(x(u),v))
            b.line(GOLD,(x(u),v),(x(u),v+2))
        b.line(OCHRE,(x(7),6),(x(6),8),(x(3),9),(x(2),11))
        b.poly(INK,(x(0),8),(x(6),10),(x(3),14),(x(1),19),(x(0),19))
        b.poly(TEAL,(x(0),9),(x(5),11),(x(2),13),(x(1),17),(x(0),18))
        b.line(DEEP,(x(4),11),(x(1),13),(x(1),15))
        b.dot(GOLD,(x(2),12))
    b.line(MINT,(9,10),(9,16))
    b.dot(PEARL,(9,10),(10,11))
    b.line(DEEP,(9,16),(10,16))
    b.line(TEAL,(9,17),(10,17))
    b = doc.cel("ink", 4)
    b.poly(INK,(0,5),(5,8),(5,3),(8,7),(10,0),(12,7),(15,3),(15,8),(19,5),(17,16),(11,19),(8,19),(2,16))
    b.poly(ASH,(3,12),(5,6),(8,9),(10,3),(13,9),(14,6),(17,12))
    b.line(HEAT,(6,11),(9,7),(10,3),(12,9),(13,10),width=2)
    b.line(COAL,(8,10),(10,5),(10,10))
    b.dot(EDGE,(9,9),(10,8))
    b.poly(BRASS,(1,7),(6,12),(13,12),(18,7),(16,15),(11,17),(8,17),(3,15))
    b.line(GOLD,(1,7),(6,12),(9,12),(10,10),(12,12),(14,11),(18,7))
    b.line(SHADE,(3,13),(8,15),(12,15),(16,13))
    b.line(GOLD,(3,15),(8,17),(11,17),(16,15))
    b.poly(INK,(7,14),(10,10),(13,14),(10,18))
    b.poly(HEAT,(8,14),(10,12),(12,14),(10,16))
    b.dot(EDGE,(9,14),(10,13),(2,8),(3,9),(4,15),(10,4))
    return doc


def glint():
    doc = Drawing(20, 20, count=10, ms=70, clip="pin-light", pivot=(10, 10))
    js = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<10; i++) {
  const f=createFrame(20,20);
  for (const [x,y,t] of [[5,8,3],[15,11,7]]) {
    const r=(t===3?[1,2,3,2,1]:[0,1,2,1,0])[i-t+2];
    if (r) sparkle(painterFor(f),x,y,r,hex("#fffff4"),hex("#ffb241"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    raw = subprocess.check_output(["node","--input-type=module","-e",js],cwd=ROOT)
    for i in range(doc.count):
        doc.cel("ink", i).image.frombytes(raw[i*1600:(i+1)*1600])
    return doc


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proof", type=Path)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--ship", action="store_true")
    modes.add_argument("--check", action="store_true")
    args = parser.parse_args()
    out = args.proof or Path(tempfile.mkdtemp())
    out.mkdir(parents=True,exist_ok=True)
    pins, light = insignia(), glint()
    for doc in (pins, light):
        doc.save(out / doc.clip, sheets=(doc.count,1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [20*i,0,20,20] and frame["ms"] == doc.frames[i].ms
        name = doc.clip+".png"
        with Image.open(dest / name) as im:
            image = im.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        if args.ship:
            image.save(PUBLIC/name, optimize=True)
        if args.ship or args.check:
            with Image.open(PUBLIC/name) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes()
    assert not light.flatten(9).getbbox()
    sheet = Image.new("RGBA",(200,84),"#1c2633")
    frames = []
    for i in range(10):
        row = Image.new("RGBA",(100,20),"#1c2633")
        for j in range(5):
            row.alpha_composite(pins.flatten(j),(20*j,0))
            row.alpha_composite(light.flatten(i),(20*j,0))
        sheet.paste(row.crop((80,0,100,20)),(i*20,64))
        frames.append(row.resize((200,40), Image.Resampling.NEAREST))
    sheet.paste(frames[-1])
    sheet.paste(ImageOps.grayscale(frames[-1].convert("RGB")).resize((100,20),Image.Resampling.NEAREST),(0,42))
    sheet.paste(frames[-1].resize((100,20),Image.Resampling.NEAREST),(100,42))
    sheet.resize((1000,420),Image.Resampling.NEAREST).save(out/"contact.png")
    frames[0].save(out/"pins.webp",save_all=True,append_images=frames[1:],lossless=True,loop=0,duration=70)


if __name__ == "__main__":
    main()
