"""Wet Pixels. The sea compass of Wyrdholt and nine native socket marks.

python -B tools/art/relic-compass.py [--ship | --check] [--proof PATH]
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


def sockets():
    d = Drawing(8, 8, clip="sockets", count=9, pivot=(4, 4))
    # Empty, thorns, venom, embers, shelter, precision, hunger, echoes, unity.
    gems = ("#273745", "#a6d75a", "#d492ec", "#ff8a45", "#8cdbea",
            "#ffdb69", "#ff5b73", "#9b9eff", "#60ead0")
    for i, color in enumerate(gems):
        b = d.cel("ink", i)
        b.poly(INK, (0, 2), (2, 0), (5, 0), (7, 2), (7, 5), (5, 7), (2, 7), (0, 5))
        b.poly(color, (1, 2), (2, 1), (5, 1), (6, 2), (6, 5), (5, 6), (2, 6), (1, 5))
        if not i:
            b.line(EDGE, (1, 4), (1, 2), (2, 1), (5, 1))
            b.line(PLATE, (6, 3), (6, 5), (5, 6), (2, 6))
        else:
            b.line(PLATE, (5, 6), (6, 5))
            b.dot(WHITE, (2, 1), (1, 2))
    # Each can also be distinguished by the cut of its tiny dark inclusion.
    d.cel("ink", 1).line(INK, (2, 4), (3, 5), (5, 2))
    d.cel("ink", 2).dot(INK, (2, 3), (4, 2), (4, 5))
    d.cel("ink", 3).poly(INK, (2, 5), (4, 2), (4, 5))
    d.cel("ink", 4).line(INK, (2, 3), (3, 2), (5, 4))
    d.cel("ink", 5).rect(INK, 3, 3, 4, 4)
    d.cel("ink", 6).line(INK, (2, 2), (5, 5))
    d.cel("ink", 7).line(INK, (3, 2), (3, 5))
    d.cel("ink", 8).line(INK, (2, 4), (5, 4))
    return d


def fjord():
    d = Drawing(192, 32, clip="fjord", pivot=(96, 15))
    b = d.cel()
    b.rect(INK, 0, 0, 191, 31)
    for y, color in ((1, "#16233f"), (6, "#1c3351"), (11, "#23516a"),
                     (15, "#377b81"), (18, "#75ac9b"), (21, "#e29c68")):
        b.rect(color, 0, y, 191, 23)
    # Pale ribbons over the Baltic horizon.
    for x in range(35, 155):
        y = round(6 + 2.2*sin(x/7) + 1.6*sin(x/4))
        b.line("#194258", (x, max(0,y-4-x%3)), (x, y))
        b.line("#266b72", (x, y-2-x%2), (x, y))
        if x%4:
            b.dot("#46aba3", (x, y))
    for x, y in ((51, 2), (59, 9), (67, 5), (71, 2), (84, 9), (89, 2),
                 (99, 1), (105, 5), (114, 3), (120, 7), (137, 4), (150, 6)):
        b.dot(GLOW, (x, y))
    for x, y, width in ((49, 5, 25), (63, 9, 17), (119, 8, 21), (140, 6, 15)):
        b.poly("#294458", (x-width, 22), (x-4, y+1), (x, y), (x+width, 22))
        b.poly("#497e89", (x-width+4, 20), (x, y), (x-5, y+9))
        b.line("#93bca9", (x-6, y+4), (x, y), (x-1, y+4), (x+2, y+2))
    b.rect("#25435f", 0, 22, 191, 31)
    for y in range(22, 32, 2):
        for x in range(48+y%3, 152, 15):
            b.line("#44818d", (x, y), (x+7, y))
            b.line("#88ae97" if y < 26 else "#2f6579", (x+3, y), (x+7, y))
        b.line(GOLD if y == 22 else "#cc7454", (106, y), (121-y%5, y))
    for sign in (-1, 1):
        def q(x, y):
            return (96+sign*x, y)
        b.poly("#1a293b", q(97, 0), q(66, 0), q(53, 12), q(29, 19), q(18, 22), q(96, 22))
        b.poly(INK, q(96, 4), q(70, 5), q(46, 16), q(29, 22), q(38, 26),
               q(23, 28), q(19, 31), q(96, 31))
        for x, y in ((24, 21), (32, 18), (38, 15), (43, 16), (51, 12), (56, 10), (82, 8)):
            b.line(INK, q(x, y-7), q(x, y+1))
            for h in (1, 4, 7):
                b.poly(INK, q(x, y-h-4), q(x-3, y-h+1), q(x+3, y-h+1))
                b.dot(TEAL, q(x-1, y-h-2), q(x-2, y-h))
        # A long-disused beacon on either bank.
        b.poly(INK, q(18, 19), q(19, 10), q(20, 8), q(23, 8), q(24, 19))
        b.line(PLATE, q(19, 17), q(20, 9), q(22, 8))
        b.line(MINT, q(21, 12), q(21, 15))
        b.dot(GLOW, q(21, 11))
        for x in range(19, 32, 4):
            b.line(PLATE, q(x, 20+x%3), q(x+2, 20+x%3))
        # Reflected moonlight picks out a few berg edges and branches.
        for x, y in ((48, 23), (56, 24), (64, 21), (83, 18)):
            b.line("#1d2b37", q(x-5, y+5), q(x-2, y+2), q(x+1, y+2), q(x+4, y-1))
            b.line("#1e3442", q(x+2, y+6), q(x+6, y+6), q(x+7, y+5))
            b.line("#283949", q(x-4, y+3), q(x-2, y+2))
        for x, y in ((55, 6), (64, 4), (80, 8), (92, 3)):
            b.line(IRON, q(x, y), q(x-2, y+3), q(x-7, y+5))
            b.line(TEAL, q(x-2, y+3), q(x-2, y+4))
            b.dot(SEA, q(x-4, y+4))
    # A distant smith's house and its warm broken reflection.
    b.rect(INK, 122, 18, 133, 21)
    b.poly(COAL, (120, 18), (126, 14), (132, 15), (135, 18))
    b.line("#c47e41", (121, 18), (126, 14), (132, 15))
    b.rect(GOLD, 124, 19, 126, 20)
    b.dot(WHITE, (129, 19), (130, 19))
    b.line("#cc7643", (123, 23), (128, 23))
    b.line(GOLD, (124, 25), (126, 25))
    b.dot(HEAT, (125, 27))
    return d


def dial():
    d = Drawing(36, 32, clip="needle", count=16, ms=130, pivot=(18, 15))
    d.add_layer("stars")
    for i, angle in enumerate((-48,-47,-46,-44,-43,-45,-46,-48,-49,-36,-8,22,18,14,-4,-31)):
        b = d.cel("ink", i)
        b.ellipse(INK, 4, 1, 32, 29)
        b.ellipse("#8b462d", 5, 2, 31, 28)
        b.ellipse(GOLD, 6, 3, 30, 27)
        b.ellipse(IRON, 7, 4, 29, 26)
        b.ellipse(INK, 9, 6, 27, 24)
        b.ellipse(TEAL, 11, 8, 25, 22)
        b.ellipse(IRON, 12, 9, 24, 21)
        b.line("#3f6782", (14, 11), (22, 19))
        b.line("#3f6782", (14, 19), (22, 11))
        b.line(WHITE, (8, 8), (11, 5), (16, 3))
        b.line(HEAT, (28, 22), (25, 25), (21, 27))
        for r in range(0, 360, 45):
            a = radians(r)
            x, y = round(18 + 10*cos(a)), round(15 + 10*sin(a))
            b.line(EDGE, (x, y), (round(x-3*cos(a)), round(y-3*sin(a))))
            if not r % 90:
                b.ellipse("#d98a37", x-1, y-1, x+1, y+1)
                b.dot(GLOW, (x, y))
        b.line(GOLD, (5, 15), (3, 15))
        b.line(GOLD, (31, 15), (33, 15))
        b.dot(WHITE, (3, 15), (33, 15))
        a = radians(angle-90)
        def p(u,v):
            return round(18+u*cos(a)-v*sin(a)), round(15+u*sin(a)+v*cos(a))
        b.poly(INK, p(-9,0), p(0,-4), p(12,0), p(0,4))
        b.poly(SEA, p(-8,0), p(0,-3), p(11,0), p(0,3))
        b.poly(MINT, p(-3,0), p(0,-3), p(11,0))
        b.line(GLOW, p(2,0), p(11,0))
        b.poly(RED, p(-9,0), p(0,-2), p(0,2))
        b.line(HEAT, p(-8,0), p(-1,0))
        b.ellipse(INK, 15, 12, 21, 18)
        b.ellipse(GOLD, 16, 13, 20, 17)
        b.dot(WHITE, (17, 14), (18, 14), (17, 15))
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<16; i++) {
  const f=createFrame(36,32);
  for (const [x,y,t] of [[10,7,2],[8,5,4],[12,3,6],[23,4,12],[26,1,13]]) {
    const r=[1, t===12 ? 3 : 2,1][i-t+1] ?? 0;
    if (r) sparkle(painterFor(f),x,y,r,hex("#fffff8"),hex("#6af8cc"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba = subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT)
    length = d.width*d.height*4
    for i in range(d.count):
        d.cel("stars", i).image.frombytes(rgba[i*length:(i+1)*length])
    return d


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="compass-"))
    size = 0
    scene, animation = fjord(), dial()
    for doc in (scene, animation, sockets()):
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
        frame.alpha_composite(animation.flatten(i), (78, 0))
        sheet.paste(frame.crop((64, 0, 128, 32)), (i % 4 * 64, i // 4 * 32))
        frames.append(frame.resize((384, 64), Image.Resampling.NEAREST))
    sheet.resize((1024, 512), Image.Resampling.NEAREST).save(out / "contact.png")
    frames[0].save(out / "compass.webp", save_all=True, append_images=frames[1:], duration=130, lossless=True, loop=0)
    frames[0].save(out / "still.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
