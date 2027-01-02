"""The Ancient Forge. Original Wet Pixels paint and a PixelFX impact burst.

python -B tools/art/ancient-hearth.py [--ship | --check] [--proof PATH]
"""
import argparse
from math import cos, radians, sin
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/four-paths"
INK, IRON, PLATE, EDGE = "#0e1520", "#243044", "#48657b", "#9ac5d1"
COAL, RED, HEAT, GOLD, WHITE = "#452024", "#a53723", "#fa7623", "#ffcb59", "#fff4b1"
TEAL, SEA, MINT, GLOW = "#195467", "#2aa3a3", "#6cedc8", "#e0ffcf"


def steel():
    d = Drawing(16, 16, clip="wyrdsteel", pivot=(8, 8))
    b = d.cel()
    # Three rune-branded ingots in a stack.
    for x, y in ((0, 7), (6, 8), (3, 2)):
        b.poly(INK, (x, y+3), (x+4, y), (x+9, y), (x+9, y+5), (x+5, y+7), (x, y+7))
        b.poly(TEAL, (x+4, y+3), (x+8, y+1), (x+8, y+4), (x+4, y+6))
        b.poly(EDGE, (x+1, y+3), (x+4, y+1), (x+8, y+1), (x+5, y+3))
        b.rect(IRON, x+1, y+4, x+4, y+6)
        b.line(GLOW, (x+1, y+3), (x+4, y+3))
        b.line(MINT, (x+5, y+3), (x+8, y+1))
        b.dot(GLOW, (x+4, y+1))
        b.dot(SEA, (x+2, y+4), (x+3, y+5), (x+2, y+6))
        b.line(PLATE, (x+4, y+1), (x+5, y+2))
    b.dot(GOLD, (13, 1), (14, 2), (13, 3), (12, 2))
    b.dot(WHITE, (13, 2))
    return d


def aurora():
    d = Drawing(16, 16, clip="aurora", pivot=(8, 8))
    b = d.cel()
    for x, y in enumerate((6, 5, 5, 6, 8, 9, 8, 5, 4, 4, 5, 6, 6, 5, 3, 3)):
        high = max(0, y-2-x % 4)
        b.line(TEAL, (x, high), (x, y))
        b.line(SEA, (x, y-1-x % 2), (x, y))
        b.dot(MINT, (x, y))
    b.dot(GLOW, (4, 7), (6, 9), (8, 4), (13, 5), (1, 1))
    b.line(PLATE, (4, 12), (13, 6), width=3)
    b.line(EDGE, (4, 11), (13, 6))
    b.line(GLOW, (6, 11), (14, 5))
    b.line(GOLD, (2, 10), (6, 14))
    b.line(HEAT, (1, 15), (3, 13))
    b.dot(WHITE, (3, 11), (0, 14), (9, 13), (13, 11))
    return d


def hearth():
    d = Drawing(192, 32, clip="hearth", pivot=(96, 20))
    b = d.cel()
    b.rect(INK, 0, 0, 191, 31)
    # Charred vault. Leave low-contrast blocks behind the two labels.
    for row in range(5):
        y = row*6
        for i in range(16):
            x = i * 13 + (row % 2) * 7 - 10
            b.rect(("#1e2732", "#182330", "#202933")[(i+2*row) % 3], x, y, x+11, y+4)
            b.line("#2b333d", (x+1, y), (x+7, y))
    b.poly(COAL, (59, 23), (82, 0), (111, 0), (132, 23))
    b.poly("#6f3022", (60, 23), (82, 6), (109, 6), (131, 23))
    b.poly(RED, (63, 23), (79, 10), (115, 10), (129, 23))
    b.ellipse("#ed5421", 67, 13, 123, 30)
    b.ellipse(HEAT, 69, 17, 122, 28)
    b.ellipse(GOLD, 75, 20, 118, 27)
    for x in (72, 81, 113, 120):
        b.poly(HEAT, (x-4, 24), (x-1, 16), (x, 18), (x+2, 11), (x+4, 24))
        b.poly(GOLD, (x-2, 22), (x, 18), (x+1, 20), (x+2, 15), (x+3, 23))
        b.line(WHITE, (x, 22), (x+2, 19))
    for side in (-1, 1):
        for n in (28, 44, 66, 87):
            x = 96 + side*n
            b.rect(INK, x-4, 0, x+4, 31)
            b.rect(IRON, x-2, 0, x+2, 31)
            b.line(PLATE, (x-2, 0), (x-2, 26))
            for y in (0, 21):
                b.rect(INK, x-5, y, x+5, y+4)
                b.rect("#684433", x-4, y+1, x+4, y+3)
                b.line("#a66b3c", (x-4, y+1), (x+3, y+1))
                b.dot("#db9d56", (x-2, y+2), (x+2, y+2))
            if n == 28:
                b.line(HEAT, (x-3*side, 4), (x-3*side, 25))
                b.line(GOLD, (x-3*side, 16), (x-3*side, 22))
                b.line(SEA, (x, 7), (x, 17))
                b.line(MINT, (x-1, 9), (x+1, 11), (x-1, 13))
        for n, length in ((18, 12), (22, 24), (75, 16)):
            x = 96 + side*n
            for y in range(-2, length, 5):
                b.rect(INK, x-1, y, x+1, y+3)
                b.line(INK, (x, y+3), (x, y+5))
                b.dot(PLATE, (x+side, y+1), (x-side, y+2))
                b.dot(GOLD if y >= 12 else EDGE, (x-side, y+1))
    b.rect(INK, 0, 24, 191, 31)
    for x in range(0, 192, 12):
        b.rect(IRON, x, 25, x+10, 29)
        b.line(PLATE, (x, 25), (x+10, 25))
        b.line("#d86f2e" if 60 < x < 128 else "#794132", (x, 24), (x+8, 24))
        b.dot(INK, (x+3, 27), (x+9, 26))
    # The horn is shorter than the heel. The die on top takes the impact.
    b.poly(INK, (79, 20), (111, 20), (110, 24), (104, 24), (103, 27),
           (108, 29), (108, 31), (85, 31), (85, 29), (90, 27), (89, 24), (85, 24))
    b.line(EDGE, (80, 20), (110, 20))
    b.line(PLATE, (82, 21), (109, 21))
    b.line(IRON, (86, 22), (108, 22))
    b.poly(PLATE, (90, 23), (102, 23), (101, 27), (104, 29), (88, 29), (92, 27))
    b.poly(IRON, (92, 24), (102, 24), (101, 27), (104, 29), (90, 29), (93, 27))
    b.line(HEAT, (89, 24), (90, 26))
    b.line(GOLD, (103, 25), (104, 24))
    b.line(MINT, (94, 25), (96, 27), (98, 25))
    b.dot(GLOW, (96, 24), (96, 26))
    b.rect(RED, 91, 18, 101, 19)
    b.line(GOLD, (92, 18), (100, 18))
    b.line(WHITE, (94, 18), (98, 18))
    return d


def strike():
    poses = (24, 23, 20, 24, 29, 34, 36, 36, 31, 18, 0, 4, 8, 13, 18, 22)
    d = Drawing(64, 32, count=len(poses), ms=110, clip="strike", pivot=(32, 20))
    d.add_layer("light")
    for i, angle in enumerate(poses):
        b = d.cel("ink", i)
        r = radians(angle)

        def xy(u, v):
            return round(46 + u*cos(r) - v*sin(r)), round(14 + u*sin(r) + v*cos(r))

        def box(color, left, top, right, bottom):
            b.poly(color, xy(left, top), xy(right, top), xy(right, bottom), xy(left, bottom))

        for x, phase in ((10, 4), (17, 0), (55, 10)):
            high = 18 - (0, 1, 2, 4, 3, 5, 3, 1)[(i+phase) % 8]
            b.poly(HEAT, (x-2, 20), (x-1, high+2), (x+1, high), (x+2, 20))
            b.poly(GOLD, (x-1, 20), (x+1, high+2), (x+1, 20))
        box(INK, -13, -2, 5, 2)
        box("#885131", -13, -1, 4, 1)
        b.line("#d28a43", xy(-12, -1), xy(4, -1))
        for u in (-8, -6, 2, 4):
            b.line(GOLD, xy(u, -1), xy(u, 1))
        box(INK, -18, -5, -10, 4)
        box(PLATE, -17, -4, -11, 3)
        box(TEAL, -16, -2, -12, 2)
        b.line(EDGE, xy(-17, -4), xy(-11, -4))
        b.line(IRON, xy(-17, -3), xy(-11, -3))
        b.line(GOLD, xy(-17, 3), xy(-11, 3))
        b.line(WHITE, xy(-18, 3), xy(-17, 3))
        b.line(MINT, xy(-16, 0), xy(-14, -2), xy(-12, 0), xy(-14, 2), xy(-16, 0))
        b.dot(GLOW, xy(-14, 0), xy(-17, -4))
        # Leather-wrapped mechanical arm at the pivot.
        b.ellipse(INK, 43, 11, 49, 17)
        b.ellipse("#955135", 44, 12, 48, 16)
        b.ellipse(GOLD, 44, 12, 47, 15)
        b.dot(COAL, (46, 14))
        b.line(INK, (47, 17), (56, 27), width=4)
        b.line(PLATE, (46, 18), (54, 27))
        b.line(HEAT, (46, 18), (50, 23))
        # Cast light follows metal contact rather than the top of the swing.
        if 10 <= i <= 12:
            b.line(WHITE if i == 10 else GOLD, (26, 19), (37, 19))
            b.line(HEAT, (24, 21), (40, 21))
            b.dot(GOLD, (26, 22), (37, 22))
        for x, y in ((9, 21), (15, 20), (12, 14), (53, 12), (20, 10), (56, 19)):
            t = (i+x) % len(poses)
            b.dot(GOLD if t % 3 else WHITE, (x+(t//3)%2, y-t//2))
    d.frames[10].events = ["strike"]
    d.frames[10].contacts["die"] = (32, 18)
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<16; i++) {
  const f=createFrame(64,32);
  for (const [x,y,t] of [[32,18,10],[24,17,11],[40,16,11],[20,12,12],[42,10,12],[16,8,13],[25,8,13]]) {
    const r=[1, t===10 ? 5 : 2,1][i-t+1] ?? 0;
    if (r && i>=10) sparkle(painterFor(f),x,y,r,hex("#ffffbf"),hex("#ffb542"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    size = d.width * d.height * 4
    for i in range(d.count):
        d.cel("light", i).image.frombytes(rgba[i*size:(i+1)*size])
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="hearth-"))
    size = 0
    scene, animation = hearth(), strike()
    for doc in (scene, animation, steel(), aurora()):
        doc.save(out / doc.clip, sheets=(doc.count, 1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        name = doc.clip+".png"
        with Image.open(dest / name) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*i, 0, doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*4, image.height*4), Image.Resampling.NEAREST).save(out / name)
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / name, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / name) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), name
    frames = []
    sheet = Image.new("RGBA", (256, 128))
    for i in range(animation.count):
        frame = scene.flatten(0)
        frame.alpha_composite(animation.flatten(i), (64, 0))
        sheet.paste(frame.crop((64, 0, 128, 32)), (i % 4 * 64, i // 4 * 32))
        frames.append(frame.resize((384, 64), Image.Resampling.NEAREST))
    sheet.resize((1024, 512), Image.Resampling.NEAREST).save(out / "contact.png")
    frames[0].save(out / "strike.webp", save_all=True, append_images=frames[1:], duration=110, lossless=True, loop=0)
    frames[0].save(out / "still.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
