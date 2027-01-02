"""Forge of the Elder Arms, with a runic beacon and a turning star ring.

python -B tools/art/elder-shrine.py [--ship | --check] [--proof PATH]
"""
import argparse
import random
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/elder"
BRASS, GOLD, LIT = "#a85d36", "#e7a65a", "#ffe29a"


def hall():
    d = Drawing(224, 36, pivot=(112, 18), clip="hall")
    b = d.cel()
    rng = random.Random(127)
    for y, h, color in [(0, 7, "#19223a"), (7, 7, "#272d48"), (14, 8, "#3d3c54"),
                        (22, 6, "#704644"), (28, 8, "#152330")]:
        b.rect(color, 0, y, 223, y+h-1)
    for i in range(80):
        x, y = rng.randrange(224), rng.randrange(21)
        b.dot(rng.choice(["#6292af", "#c89f87", "#677ca1"]), (x, y))
    for x, y in ((49, 5), (72, 10), (94, 6), (117, 7), (134, 15), (172, 5), (202, 7)):
        b.line("#c8d3b7", (x, y-1), (x, y+1))
        b.line("#92b0bc", (x-1, y), (x+1, y))
        b.dot("#edf1d0", (x, y))
    for x, h in ((0, 15), (18, 19), (36, 12), (53, 14), (82, 8), (92, 12), (101, 9),
                 (123, 13), (144, 9), (159, 12), (169, 16), (197, 8), (218, 16)):
        y = 27-h
        b.poly("#37475b", (x-19, 28), (x, y), (x+18, 28))
        b.poly("#66849a", (x-10, y+8), (x, y), (x+3, y+6), (x-2, y+3), (x-2, y+7),
               (x-4, y+5))
        b.line("#9f998e", (x, y), (x+8, y+7))
    for x in range(-2, 225, 2):
        b.poly("#142637", (x-3, 29), (x, rng.randint(17, 26)), (x+3, 29))
    # Fallen gallery of carved stones behind the anvil.
    d.add_layer("arches")
    b = d.cel("arches")
    for x, y in ((6, 8), (32, 3), (58, 12), (86, 2), (103, 14), (123, 4), (173, 7), (197, 6), (215, 11)):
        b.rect("#12202d", x-4, y+2, x+4, 28)
        b.rect("#233444", x-4, y+3, x-1, 25)
        b.rect("#314352", x-1, y+3, x+3, 25)
        b.line("#906852", (x+3, y+4), (x+3, 24))
        for top in (y, y+3, 26):
            b.rect("#141f2b", x-6, top, x+6, top+2)
            b.line("#5c5653", (x-5, top), (x+5, top))
            b.dot(GOLD, (x+4, top+1))
        b.line("#a87452", (x, y+7), (x, y+12))
        b.line(BRASS, (x-2, y+9), (x, y+7), (x+1, y+9))
    b.rect("#261e2b", 0, 29, 223, 35)
    for i in range(3):
        for x in range(-i*8, 224, 17):
            b.line(rng.choice(["#51303b", "#714238", "#543339"]), (x, 29+i*3), (x+15, 29+i*3))
    for x, direction in ((123, 1), (173, -1)):
        edge = x + direction * 4
        b.line("#c37842", (edge, 12), (edge, 24))
        b.line("#ffbf64", (edge, 14), (edge, 18))
        b.line("#c46134", (edge, 26), (edge - direction * 5, 26))
    for x in range(119, 175, 3):
        y = rng.randrange(8, 27)
        if x < 128 or x > 168:
            continue
        b.dot(GOLD if x % 2 else BRASS, (x, y))
    # A bronze dial split into ten facets. The eclipsed centre stays dark.
    d.add_layer("dial")
    b = d.cel("dial")
    for r, color in ((14, "#18202d"), (13, "#854640"), (12, "#d08747"),
                     (11, "#243543"), (9, "#385263"), (8, "#172838")):
        b.ellipse(color, 148-r, 15-r, 148+r, 15+r)
    for x, y in ((148, 3), (155, 5), (160, 11), (160, 19), (155, 25),
                 (148, 27), (141, 25), (136, 19), (136, 11), (141, 5)):
        b.poly("#422736", (x-2, y), (x, y-2), (x+2, y), (x, y+2))
        b.line(GOLD, (x, y-1), (x, y+1))
        b.line(BRASS, (x-1, y), (x+1, y))
        b.dot(LIT, (x, y))
    for dx in (-5, 5):
        b.line("#507374", (148+dx, 14), (148+dx, 11), (148, 7))
        b.line("#346263", (148+dx, 16), (148+dx, 19), (148, 22))
    # Tempered steel, chisel marks and warm reflected bands.
    d.add_layer("forge")
    b = d.cel("forge")
    for y, r, color in ((30, 21, "#b55b33"), (31, 25, "#824036"), (33, 14, "#5d3237")):
        b.line(color, (148-r, y), (148+r, y))
    for x, y, w in ((130, 29, 6), (135, 32, 5), (144, 33, 8),
                    (148, 35, 3), (158, 33, 3), (158, 29, 8), (124, 32, 3)):
        b.line("#b75029", (x, y), (x+w, y))
        b.line("#df7d39", (x+1, y), (x+w-1, y))
    b.poly("#101924", (132, 21), (158, 21), (157, 26), (153, 27),
           (159, 32), (138, 32), (143, 27), (136, 26))
    b.poly("#354357", (132, 22), (157, 22), (156, 25), (152, 26), (144, 26), (136, 25))
    b.line("#8c7770", (135, 23), (143, 24), (151, 24))
    b.line("#e99f5c", (134, 22), (156, 22))
    b.line("#fff1a7", (142, 22), (151, 22))
    b.line("#94765b", (140, 30), (156, 30))
    b.line("#794441", (141, 31), (158, 31))
    b.line(GOLD, (146, 26), (148, 28), (150, 26))
    b.dot(LIT, (148, 27), (140, 23), (155, 23))
    return d


def beacon():
    d = Drawing(32, 26, count=10, ms=130, pivot=(16, 15), clip="beacon")
    d.add_layer("light")
    for i, rise in enumerate((0, 0, 1, 1, 2, 2, 2, 1, 1, 0)):
        b = d.cel("ink", i)
        y = 15-rise
        b.poly("#ca412a", (15, y-6), (20, y), (16, y+6), (12, y))
        b.poly("#ff8f2d", (16, y-5), (19, y), (16, y+4), (13, y))
        b.poly("#ffdc61", (16, y-4), (18, y), (16, y+4), (14, y))
        b.line("#fffbea", (16, y-2), (16, y+2))
        b.line("#fffabe", (10, y), (22, y))
        b.dot(GOLD, (11, y-3), (21, y+2))
        b.dot("#ffe067", (16, 22), (13+rise, 22), (18+rise, 22))
        b.dot("#ffcb61", (7 + i%3, 21-i), (24-i%2, 20-(i+3)%10))
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
const facets=[[16,3],[23,5],[28,11],[28,19],[23,25],[16,27],[9,25],[4,19],[4,11],[9,5]];
for (let i=0; i<10; i++) {
  const f = createFrame(32,26);
  for (const [j,r] of [[i,2],[(i+9)%10,1]]) {
    const [x,y]=facets[j];
    if(y<21) sparkle(painterFor(f), x, y, r, hex("#fff4d8"), hex("#ffd65e"), 0);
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
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="shrine-"))
    print(out)
    size = 0
    room, light = hall(), beacon()
    for doc in (room, light):
        doc.save(out / doc.clip, sheets=(doc.count, 1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        file = doc.clip+".png"
        with Image.open(dest / file) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*i, 0, doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*2, image.height*2), Image.Resampling.NEAREST).save(out / file)
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    frames = []
    sheet = Image.new("RGBA", (448, 72*light.count))
    for i in range(light.count):
        scene = room.flatten()
        scene.alpha_composite(light.flatten(i), (132, 0))
        frame = scene.resize((448, 72), Image.Resampling.NEAREST)
        frames.append(frame)
        sheet.paste(frame, (0, i*72))
    frames[0].save(out / "ring.webp", save_all=True, append_images=frames[1:],
                   duration=130, lossless=True, loop=0)
    sheet.save(out / "motion.png")
    ImageOps.grayscale(frames[0]).save(out / "value.png")
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
